package com.lamna.chat.service;

import com.lamna.chat.dto.ConversacionSummaryDTO;
import com.lamna.chat.dto.MensajeHistorialDTO;
import com.lamna.chat.entity.ConversacionChat;
import com.lamna.chat.entity.MensajeChat;
import com.lamna.chat.exception.ConversacionNoEncontradaException;
import com.lamna.chat.repository.ConversacionChatRepository;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Historial persistente de conversaciones del asesor (estilo Gemini).
 * MySQL es la fuente de verdad; la {@link ChatMemory} en memoria se rehidrata
 * bajo demanda cuando el usuario reabre una conversación antigua.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ConversacionService {

    static final int MAX_LONGITUD_TITULO = 80;
    private static final int MAX_LONGITUD_ID = 36;

    private final ConversacionChatRepository conversacionChatRepository;
    private final UsuarioRepository usuarioRepository;
    private final ChatMemory chatMemory;

    /**
     * Persiste un turno completo (mensaje del usuario + respuesta del asistente).
     * Si el turno incluye un adjunto, se añade también a la memoria del modelo,
     * porque en ese caso no ha pasado por el advisor de memoria de Spring AI.
     */
    @Transactional(rollbackFor = Exception.class)
    public String registrarTurno(String emailUsuario, String conversationId, String mensajeUsuario,
                                 String adjuntoNombre, String respuestaAsistente) {
        Usuario usuario = obtenerUsuario(emailUsuario);
        String id = normalizarId(conversationId);
        LocalDateTime ahora = LocalDateTime.now();

        ConversacionChat conversacion = conversacionChatRepository.findByIdAndUsuarioId(id, usuario.getId())
                .orElseGet(() -> {
                    if (conversacionChatRepository.existsById(id)) {
                        log.warn("Acceso denegado (IDOR): {} intentó escribir en la conversación ajena {}",
                                emailUsuario, id);
                        throw new ConversacionNoEncontradaException(id);
                    }
                    return ConversacionChat.builder()
                            .id(id)
                            .usuario(usuario)
                            .titulo(generarTitulo(mensajeUsuario, adjuntoNombre))
                            .createdAt(ahora)
                            .updatedAt(ahora)
                            .build();
                });

        boolean conAdjunto = StringUtils.hasText(adjuntoNombre);
        String textoUsuario = StringUtils.hasText(mensajeUsuario)
                ? mensajeUsuario
                : (conAdjunto ? "Documento adjunto: " + adjuntoNombre : "(mensaje vacío)");

        conversacion.getMensajes().add(MensajeChat.builder()
                .conversacion(conversacion)
                .rol(conAdjunto ? MensajeChat.ROL_DOCUMENTO : MensajeChat.ROL_USUARIO)
                .contenido(textoUsuario)
                .adjuntoNombre(conAdjunto ? recortar(adjuntoNombre, 150) : null)
                .createdAt(ahora)
                .build());

        if (StringUtils.hasText(respuestaAsistente)) {
            conversacion.getMensajes().add(MensajeChat.builder()
                    .conversacion(conversacion)
                    .rol(MensajeChat.ROL_ASISTENTE)
                    .contenido(respuestaAsistente)
                    .createdAt(ahora.plusNanos(1_000))
                    .build());
        }

        conversacion.setUpdatedAt(ahora);
        conversacionChatRepository.save(conversacion);

        if (conAdjunto) {
            List<Message> extra = new ArrayList<>();
            extra.add(new UserMessage("[Documento adjunto: " + adjuntoNombre + "] " + textoUsuario));
            if (StringUtils.hasText(respuestaAsistente)) {
                extra.add(new AssistantMessage(respuestaAsistente));
            }
            chatMemory.add(claveMemoria(emailUsuario, id), extra);
        }

        log.debug("Turno registrado en la conversación {} de {} ({} mensajes)", id, emailUsuario,
                conversacion.getMensajes().size());
        return id;
    }

    public List<ConversacionSummaryDTO> listarConversaciones(String emailUsuario) {
        Usuario usuario = obtenerUsuario(emailUsuario);
        return conversacionChatRepository.findByUsuarioIdOrderByUpdatedAtDesc(usuario.getId()).stream()
                .map(c -> ConversacionSummaryDTO.builder()
                        .id(c.getId())
                        .titulo(c.getTitulo())
                        .updatedAt(c.getUpdatedAt())
                        .totalMensajes(c.getMensajes() != null ? c.getMensajes().size() : 0)
                        .build())
                .toList();
    }

    public List<MensajeHistorialDTO> obtenerMensajesYRehidratarMemoria(String emailUsuario, String conversationId) {
        ConversacionChat conversacion = obtenerPropia(emailUsuario, conversationId);
        rehidratarMemoriaSiExiste(emailUsuario, conversacion);
        return conversacion.getMensajes().stream()
                .map(m -> MensajeHistorialDTO.builder()
                        .rol(m.getRol())
                        .contenido(m.getContenido())
                        .adjuntoNombre(m.getAdjuntoNombre())
                        .fecha(m.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarConversacion(String emailUsuario, String conversationId) {
        ConversacionChat conversacion = obtenerPropia(emailUsuario, conversationId);
        chatMemory.clear(claveMemoria(emailUsuario, conversacion.getId()));
        conversacionChatRepository.delete(conversacion);
        log.info("Conversación {} eliminada por {}", conversacion.getId(), emailUsuario);
    }

    void rehidratarMemoriaSiExiste(String emailUsuario, ConversacionChat conversacion) {
        String clave = claveMemoria(emailUsuario, conversacion.getId());
        List<Message> actuales = chatMemory.get(clave);
        if (actuales != null && !actuales.isEmpty()) {
            return;
        }
        List<Message> mensajes = conversacion.getMensajes().stream()
                .<Message>map(m -> switch (m.getRol()) {
                    case MensajeChat.ROL_ASISTENTE -> new AssistantMessage(m.getContenido());
                    case MensajeChat.ROL_DOCUMENTO -> new UserMessage(
                            "[Documento adjunto: " + m.getAdjuntoNombre() + "] " + m.getContenido());
                    default -> new UserMessage(m.getContenido());
                })
                .toList();
        if (!mensajes.isEmpty()) {
            chatMemory.add(clave, mensajes);
            log.debug("Memoria rehidratada para la conversación {} ({} mensajes)", conversacion.getId(),
                    mensajes.size());
        }
    }

    private ConversacionChat obtenerPropia(String emailUsuario, String conversationId) {
        Usuario usuario = obtenerUsuario(emailUsuario);
        if (!StringUtils.hasText(conversationId)) {
            throw new ConversacionNoEncontradaException(String.valueOf(conversationId));
        }
        return conversacionChatRepository.findByIdAndUsuarioId(conversationId, usuario.getId())
                .orElseThrow(() -> {
                    log.warn("Conversación {} no encontrada o ajena para {}", conversationId, emailUsuario);
                    return new ConversacionNoEncontradaException(conversationId);
                });
    }

    private Usuario obtenerUsuario(String email) {
        return usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + email));
    }

    public static String claveMemoria(String email, String conversationId) {
        return email + "::" + conversationId;
    }

    static String generarTitulo(String mensajeUsuario, String adjuntoNombre) {
        String base = StringUtils.hasText(mensajeUsuario) ? mensajeUsuario
                : (StringUtils.hasText(adjuntoNombre) ? "Documento: " + adjuntoNombre : "Nueva conversación");
        String limpio = base.replaceAll("[\\r\\n\\t]+", " ").replaceAll("\\s{2,}", " ").trim();
        if (limpio.length() > MAX_LONGITUD_TITULO) {
            limpio = limpio.substring(0, MAX_LONGITUD_TITULO - 3).trim() + "...";
        }
        return limpio.isEmpty() ? "Nueva conversación" : limpio;
    }

    private static String normalizarId(String conversationId) {
        if (!StringUtils.hasText(conversationId)) {
            return UUID.randomUUID().toString();
        }
        String id = conversationId.trim();
        return id.length() > MAX_LONGITUD_ID ? id.substring(0, MAX_LONGITUD_ID) : id;
    }

    private static String recortar(String texto, int max) {
        return texto.length() > max ? texto.substring(0, max) : texto;
    }
}
