package com.lamna.chat.api;

import com.lamna.chat.dto.ChatRequestDTO;
import com.lamna.chat.dto.ChatResponseDTO;
import com.lamna.chat.dto.ConversacionSummaryDTO;
import com.lamna.chat.dto.DocumentoChatResponseDTO;
import com.lamna.chat.dto.MensajeHistorialDTO;
import com.lamna.chat.service.ConversacionService;
import com.lamna.finance.ia.AnalisisDocumentoService;
import com.lamna.finance.ia.DocumentoExtraccionDTO;
import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CuentaService;
import com.lamna.shared.AsesorProperties;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.util.StringUtils;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import reactor.core.publisher.Flux;

import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private static final String PROMPT_ASESOR = "asesor";
    private static final int MAX_LONGITUD_NOMBRE_CUENTA = 50;

    /**
     * Plantilla de sistema: el prompt base del asesor más el contexto financiero.
     * El contexto se pasa como parámetro ({contextoFinanciero}) y no concatenado,
     * así el texto del usuario (p. ej. nombres de cuenta) nunca se interpreta como
     * plantilla.
     */
    private static final String SUFIJO_CONTEXTO = """


            Contexto financiero actual del usuario (saldos de sus cuentas): {contextoFinanciero}
            Úsalo como referencia para personalizar tu consejo, sin repetirlo literalmente salvo que sea relevante.
            """;

    private static final String MENSAJE_PROVEEDOR_NO_DISPONIBLE =
            "El proveedor de IA seleccionado no está disponible en este momento. "
                    + "Inténtalo de nuevo más tarde o prueba con otro motor.";
    private static final int MAX_LONGITUD_ID_CONVERSACION = 36;

    private final ModelRouter modelRouter;
    private final AsesorProperties asesorProperties;
    private final ChatMemory chatMemory;
    private final CuentaService cuentaService;
    private final ConversacionService conversacionService;
    private final AnalisisDocumentoService analisisDocumentoService;
    private final UsuarioRepository usuarioRepository;

    @PostMapping
    public ChatResponseDTO chat(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody ChatRequestDTO peticion) {
        String conversationId = idConversacionODefecto(peticion.conversationId());
        log.debug("Chat simple en la conversación {}", conversationId);

        ChatClient cliente = modelRouter.getCliente(TaskType.CHAT_SIMPLE);

        ChatResponse respuesta = cliente.prompt()
                .user(peticion.mensaje())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, conversationId)))
                .call()
                .chatResponse();

        ChatResponseDTO dto = construirRespuesta(respuesta, TaskType.CHAT_SIMPLE, conversationId);
        persistirTurnoSeguro(emailDe(oauth2User), conversationId, peticion.mensaje(), null, dto.respuesta());
        return dto;
    }

    @PostMapping("/asesor")
    public ChatResponseDTO asesor(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody ChatRequestDTO peticion) {
        String conversationId = idConversacionODefecto(peticion.conversationId());
        String email = emailDe(oauth2User);
        log.debug("Consulta al asesor financiero de {} en la conversación {}", email, conversationId);

        ChatClient cliente = modelRouter.getCliente(TaskType.ASESOR_FINANCIERO);

        String resumenSaldos = resumenSaldos(email);
        String systemConContexto = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + SUFIJO_CONTEXTO;

        ChatResponse respuesta = cliente.prompt()
                .system(s -> s.text(systemConContexto).param("contextoFinanciero", resumenSaldos))
                .user(peticion.mensaje())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, conversationId)))
                .call()
                .chatResponse();

        ChatResponseDTO dto = construirRespuesta(respuesta, TaskType.ASESOR_FINANCIERO, conversationId);
        persistirTurnoSeguro(email, conversationId, peticion.mensaje(), null, dto.respuesta());
        return dto;
    }

    /**
     * Stream SSE en Markdown. Cada fragmento del modelo se emite tal cual (sin espacios
     * artificiales); el texto completo se acumula y se persiste en MySQL al terminar.
     * Al final se emite un evento con nombre {@code done} para que el navegador cierre
     * el EventSource limpiamente.
     */
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> stream(
            @RequestParam @NotBlank String mensaje,
            @RequestParam(required = false) String conversationId,
            @RequestParam(defaultValue = "ASESOR_FINANCIERO") TaskType modo,
            HttpServletResponse response,
            @AuthenticationPrincipal OAuth2User oauth2User) {
        String id = idConversacionODefecto(conversationId);
        String email = emailDe(oauth2User);
        response.setHeader("X-Conversation-Id", id);

        log.debug("Iniciando stream SSE ({}) para {} en la conversación {}", modo, email, id);

        final ChatClient cliente;
        try {
            cliente = modelRouter.getCliente(modo);
        } catch (ProveedorNoDisponibleException ex) {
            log.warn("Proveedor no disponible para el stream SSE ({}) de {}: {}", modo, email, ex.getMessage());
            return Flux.just(evento(MENSAJE_PROVEEDOR_NO_DISPONIBLE), eventoFin());
        }

        String resumenSaldos = resumenSaldos(email);
        String systemConContexto = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + SUFIJO_CONTEXTO;
        StringBuilder acumulado = new StringBuilder();

        Flux<ServerSentEvent<String>> fragmentos = cliente.prompt()
                .system(s -> s.text(systemConContexto).param("contextoFinanciero", resumenSaldos))
                .user(mensaje)
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, id)))
                .stream()
                .content()
                .filter(t -> t != null && !t.isEmpty())
                .doOnNext(acumulado::append)
                .map(ChatController::evento)
                .doOnComplete(() -> {
                    if (!acumulado.isEmpty()) {
                        persistirTurnoSeguro(email, id, mensaje, null, acumulado.toString());
                    }
                })
                .onErrorResume(ex -> {
                    Throwable causa = ex;
                    while (causa.getCause() != null && causa.getCause() != causa) {
                        causa = causa.getCause();
                    }
                    log.error("Error durante el streaming SSE con el modo {}: {}", modo, causa.getMessage(), ex);
                    return Flux.just(evento(MENSAJE_PROVEEDOR_NO_DISPONIBLE));
                });

        return fragmentos.concatWith(Flux.just(eventoFin()));
    }

    @PostMapping(value = "/documento", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentoChatResponseDTO> analizarDocumento(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestPart("archivo") MultipartFile archivo,
            @RequestParam(required = false) String nota,
            @RequestParam(required = false) String conversationId) {
        String id = idConversacionODefecto(conversationId);
        String email = emailDe(oauth2User);
        String nombreArchivo = nombreSeguro(archivo.getOriginalFilename());
        log.info("Documento '{}' recibido de {} en la conversación {}", nombreArchivo, email, id);

        UUID usuarioId = usuarioRepository.findByEmail(email).map(Usuario::getId).orElse(null);
        DocumentoExtraccionDTO extraccion = analisisDocumentoService.analizarDocumento(usuarioId, archivo);

        String notaLimpia = StringUtils.hasText(nota) ? recortar(nota.trim(), 2000) : null;
        conversacionService.registrarTurno(email, id, notaLimpia, nombreArchivo, resumenExtraccion(extraccion));

        DocumentoChatResponseDTO body = DocumentoChatResponseDTO.builder()
                .conversationId(id)
                .nombreArchivo(nombreArchivo)
                .extraccion(extraccion)
                .build();
        return ResponseEntity.ok()
                .header("X-Conversation-Id", id)
                .body(body);
    }

    @GetMapping("/conversaciones")
    public List<ConversacionSummaryDTO> conversaciones(@AuthenticationPrincipal OAuth2User oauth2User) {
        return conversacionService.listarConversaciones(emailDe(oauth2User));
    }

    @DeleteMapping("/{conversationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void borrarConversacion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId) {
        log.info("Borrando la conversación {}", conversationId);
        conversacionService.eliminarConversacion(emailDe(oauth2User), conversationId);
    }

    @GetMapping("/{conversationId}/historial")
    public List<MensajeHistorialDTO> historial(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId) {
        return conversacionService.obtenerMensajesYRehidratarMemoria(emailDe(oauth2User), conversationId);
    }

    /**
     * Construye un evento SSE con el fragmento exacto del modelo. Spring escribe
     * {@code data:} sin espacio y el navegador descarta un único espacio inicial por
     * línea, así que se antepone ese espacio de protocolo a cada línea: el cliente
     * recibe el texto original intacto (espacios, sangrías Markdown y saltos de línea).
     */
    static ServerSentEvent<String> evento(String texto) {
        String codificado = " " + texto.replace("\r\n", "\n").replace("\n", "\n ");
        return ServerSentEvent.<String>builder().data(codificado).build();
    }

    private static ServerSentEvent<String> eventoFin() {
        return ServerSentEvent.<String>builder().event("done").data("[DONE]").build();
    }

    private void persistirTurnoSeguro(String email, String conversationId, String mensaje,
                                      String adjunto, String respuesta) {
        try {
            conversacionService.registrarTurno(email, conversationId, mensaje, adjunto, respuesta);
        } catch (Exception ex) {
            log.warn("No se pudo persistir el turno de la conversación {}: {}", conversationId, ex.getMessage());
        }
    }

    private static String resumenExtraccion(DocumentoExtraccionDTO e) {
        if (!e.esDocumentoFinanciero()) {
            return "El archivo no parece una factura, ticket o recibo. "
                    + (StringUtils.hasText(e.justificacion()) ? e.justificacion() : "");
        }
        return """
                **Documento analizado**

                - Concepto: %s
                - Importe: %s EUR
                - Tipo: %s
                - Categoría: %s
                - Fecha: %s
                - Confianza: %d%%

                Pendiente de validación por el usuario.""".formatted(
                e.concepto() != null ? e.concepto() : "-",
                e.importe() != null ? e.importe().toPlainString() : "-",
                e.tipo() != null ? e.tipo().name() : "-",
                e.categoria() != null ? e.categoria() : "-",
                e.fechaDetectada() != null ? e.fechaDetectada().toString() : "-",
                Math.round(e.nivelConfianza() * 100));
    }

    private static String nombreSeguro(String original) {
        if (!StringUtils.hasText(original)) {
            return "documento";
        }
        String limpio = StringUtils.getFilename(original.replace('\\', '/'));
        limpio = limpio == null ? "documento" : limpio.replaceAll("[\\r\\n\\t]", " ").trim();
        return recortar(limpio.isEmpty() ? "documento" : limpio, 150);
    }

    private static String recortar(String texto, int max) {
        return texto.length() > max ? texto.substring(0, max) : texto;
    }

    private String idConversacionODefecto(String conversationId) {
        if (!StringUtils.hasText(conversationId)) {
            return UUID.randomUUID().toString();
        }
        String id = conversationId.trim();
        return id.length() > MAX_LONGITUD_ID_CONVERSACION ? id.substring(0, MAX_LONGITUD_ID_CONVERSACION) : id;
    }

    /**
     * La memoria es global a la aplicación; se antepone el email para que un
     * usuario
     * no pueda leer ni borrar las conversaciones de otro conociendo (o adivinando)
     * su ID.
     */
    private String claveMemoria(OAuth2User oauth2User, String conversationId) {
        return ConversacionService.claveMemoria(emailDe(oauth2User), conversationId);
    }

    private String emailDe(OAuth2User oauth2User) {
        return oauth2User.getAttribute("email");
    }

    private String resumenSaldos(String email) {
        List<CuentaResponseDTO> cuentas = cuentaService.listarCuentasPorEmail(email);
        if (cuentas.isEmpty()) {
            return "el usuario todavía no tiene cuentas registradas";
        }
        return cuentas.stream()
                .map(cuenta -> "%s (%s): %s€".formatted(
                        limpiar(cuenta.nombre()),
                        cuenta.tipo(),
                        cuenta.saldo().setScale(2, RoundingMode.HALF_UP).toPlainString()))
                .collect(Collectors.joining(", "));
    }

    /**
     * Evita que un nombre de cuenta malicioso introduzca saltos de línea o texto
     * excesivo en el prompt.
     */
    private String limpiar(String texto) {
        String limpio = texto.replaceAll("[\\r\\n]+", " ").trim();
        return limpio.length() > MAX_LONGITUD_NOMBRE_CUENTA
                ? limpio.substring(0, MAX_LONGITUD_NOMBRE_CUENTA)
                : limpio;
    }

    private ChatResponseDTO construirRespuesta(ChatResponse respuesta, TaskType tarea, String conversationId) {
        if (respuesta == null || respuesta.getResult() == null) {
            throw new IllegalStateException("El modelo no devolvió ninguna respuesta para la tarea " + tarea);
        }
        String modelo = respuesta.getMetadata() != null && StringUtils.hasText(respuesta.getMetadata().getModel())
                ? respuesta.getMetadata().getModel()
                : tarea.name();

        return ChatResponseDTO.builder()
                .respuesta(respuesta.getResult().getOutput().getText())
                .modeloUsado(modelo)
                .conversationId(conversationId)
                .build();
    }
}
