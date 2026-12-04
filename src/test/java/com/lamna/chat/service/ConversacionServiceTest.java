package com.lamna.chat.service;

import com.lamna.chat.dto.ConversacionSummaryDTO;
import com.lamna.chat.dto.MensajeHistorialDTO;
import com.lamna.chat.entity.ConversacionChat;
import com.lamna.chat.entity.MensajeChat;
import com.lamna.chat.exception.ConversacionNoEncontradaException;
import com.lamna.chat.repository.ConversacionChatRepository;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConversacionServiceTest {

    @Mock
    private ConversacionChatRepository conversacionChatRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private ChatMemory chatMemory;

    private ConversacionService conversacionService;

    private Usuario ana;

    @BeforeEach
    void setUp() {
        conversacionService = new ConversacionService(conversacionChatRepository, usuarioRepository, chatMemory);
        ana = Usuario.builder().id(UUID.randomUUID()).email("ana@lamna.dev").nombre("Ana").build();
    }

    @Test
    void registrarTurnoDebeCrearConversacionYPersistirAmbosMensajes() {
        String convId = UUID.randomUUID().toString();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convId, ana.getId())).thenReturn(Optional.empty());
        when(conversacionChatRepository.existsById(convId)).thenReturn(false);
        when(conversacionChatRepository.save(any(ConversacionChat.class))).thenAnswer(inv -> inv.getArgument(0));

        String idDevuelto = conversacionService.registrarTurno(
                "ana@lamna.dev", convId, "¿Cómo ahorro el 20% cada mes?", null, "**Plan**: separa el 20% al cobrar.");

        assertThat(idDevuelto).isEqualTo(convId);

        ArgumentCaptor<ConversacionChat> captor = ArgumentCaptor.forClass(ConversacionChat.class);
        verify(conversacionChatRepository).save(captor.capture());
        ConversacionChat guardada = captor.getValue();
        assertThat(guardada.getTitulo()).isEqualTo("¿Cómo ahorro el 20% cada mes?");
        assertThat(guardada.getMensajes()).hasSize(2);
        assertThat(guardada.getMensajes().get(0).getRol()).isEqualTo(MensajeChat.ROL_USUARIO);
        assertThat(guardada.getMensajes().get(1).getRol()).isEqualTo(MensajeChat.ROL_ASISTENTE);
        verify(chatMemory, never()).add(any(), anyList());
    }

    @Test
    void registrarTurnoConDocumentoDebeGuardarAdjuntoYActualizarChatMemory() {
        String convId = UUID.randomUUID().toString();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convId, ana.getId())).thenReturn(Optional.empty());
        when(conversacionChatRepository.existsById(convId)).thenReturn(false);
        when(conversacionChatRepository.save(any(ConversacionChat.class))).thenAnswer(inv -> inv.getArgument(0));

        conversacionService.registrarTurno(
                "ana@lamna.dev", convId, "Ticket de compra", "mercadona.jpg", "**Documento analizado**");

        ArgumentCaptor<ConversacionChat> captor = ArgumentCaptor.forClass(ConversacionChat.class);
        verify(conversacionChatRepository).save(captor.capture());
        assertThat(captor.getValue().getMensajes().get(0).getRol()).isEqualTo(MensajeChat.ROL_DOCUMENTO);
        assertThat(captor.getValue().getMensajes().get(0).getAdjuntoNombre()).isEqualTo("mercadona.jpg");
        verify(chatMemory).add(eq("ana@lamna.dev::" + convId), anyList());
    }

    @Test
    void registrarTurnoDebeRechazarPorIdorSiElIdPerteneceAOtroUsuario() {
        String convAjena = UUID.randomUUID().toString();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convAjena, ana.getId())).thenReturn(Optional.empty());
        when(conversacionChatRepository.existsById(convAjena)).thenReturn(true);

        assertThatThrownBy(() -> conversacionService.registrarTurno(
                "ana@lamna.dev", convAjena, "Hola", null, "Respuesta"))
                .isInstanceOf(ConversacionNoEncontradaException.class);

        verify(conversacionChatRepository, never()).save(any());
    }

    @Test
    void obtenerMensajesYRehidratarMemoriaDebeRehidratarSiMemoriaEstaVacia() {
        String convId = UUID.randomUUID().toString();
        ConversacionChat conv = ConversacionChat.builder()
                .id(convId)
                .usuario(ana)
                .titulo("Presupuesto")
                .createdAt(LocalDateTime.now().minusHours(2))
                .updatedAt(LocalDateTime.now().minusHours(1))
                .mensajes(new ArrayList<>())
                .build();
        conv.getMensajes().add(MensajeChat.builder()
                .conversacion(conv).rol(MensajeChat.ROL_USUARIO).contenido("Hola").createdAt(LocalDateTime.now()).build());
        conv.getMensajes().add(MensajeChat.builder()
                .conversacion(conv).rol(MensajeChat.ROL_ASISTENTE).contenido("¡Hola!").createdAt(LocalDateTime.now()).build());

        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convId, ana.getId())).thenReturn(Optional.of(conv));
        when(chatMemory.get("ana@lamna.dev::" + convId)).thenReturn(List.of());

        List<MensajeHistorialDTO> historial = conversacionService.obtenerMensajesYRehidratarMemoria("ana@lamna.dev", convId);

        assertThat(historial).hasSize(2);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Message>> memCaptor = ArgumentCaptor.forClass(List.class);
        verify(chatMemory).add(eq("ana@lamna.dev::" + convId), memCaptor.capture());
        assertThat(memCaptor.getValue()).hasSize(2);
    }

    @Test
    void obtenerMensajesNoDebeDuplicarMemoriaCuandoYaExiste() {
        String convId = UUID.randomUUID().toString();
        ConversacionChat conv = ConversacionChat.builder()
                .id(convId).usuario(ana).titulo("Test").mensajes(new ArrayList<>()).build();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convId, ana.getId())).thenReturn(Optional.of(conv));
        when(chatMemory.get("ana@lamna.dev::" + convId)).thenReturn(List.of(new UserMessage("Previo")));

        conversacionService.obtenerMensajesYRehidratarMemoria("ana@lamna.dev", convId);

        verify(chatMemory, never()).add(any(), anyList());
    }

    @Test
    void eliminarConversacionDebeBorrarDeMySqlYLimpiarChatMemoryYProtegerIdor() {
        String convPropiaId = UUID.randomUUID().toString();
        String convAjenaId = UUID.randomUUID().toString();
        ConversacionChat conv = ConversacionChat.builder()
                .id(convPropiaId).usuario(ana).titulo("Ahorro").mensajes(new ArrayList<>()).build();

        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByIdAndUsuarioId(convPropiaId, ana.getId())).thenReturn(Optional.of(conv));
        when(conversacionChatRepository.findByIdAndUsuarioId(convAjenaId, ana.getId())).thenReturn(Optional.empty());

        conversacionService.eliminarConversacion("ana@lamna.dev", convPropiaId);
        verify(chatMemory).clear("ana@lamna.dev::" + convPropiaId);
        verify(conversacionChatRepository).delete(conv);

        assertThatThrownBy(() -> conversacionService.eliminarConversacion("ana@lamna.dev", convAjenaId))
                .isInstanceOf(ConversacionNoEncontradaException.class);
    }

    @Test
    void listarConversacionesDebeDevolverResumenesOrdenados() {
        ConversacionChat c = ConversacionChat.builder()
                .id("conv-1").usuario(ana).titulo("Plan de ahorro")
                .updatedAt(LocalDateTime.now())
                .mensajes(List.of(
                        MensajeChat.builder().rol(MensajeChat.ROL_USUARIO).contenido("a").build(),
                        MensajeChat.builder().rol(MensajeChat.ROL_ASISTENTE).contenido("b").build()
                ))
                .build();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));
        when(conversacionChatRepository.findByUsuarioIdOrderByUpdatedAtDesc(ana.getId())).thenReturn(List.of(c));

        List<ConversacionSummaryDTO> lista = conversacionService.listarConversaciones("ana@lamna.dev");

        assertThat(lista).hasSize(1);
        assertThat(lista.get(0).titulo()).isEqualTo("Plan de ahorro");
        assertThat(lista.get(0).totalMensajes()).isEqualTo(2);
    }
}
