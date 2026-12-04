package com.lamna.chat.routing;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@ExtendWith(MockitoExtension.class)
class ModelRouterTest {

    @Mock
    private ChatClient chatClientSimple;

    @Mock
    private ChatClient chatClientGemini;

    @Mock
    private ChatClient chatClientStatelessOllama;

    @Mock
    private ChatClient chatClientStatelessGemini;

    @Test
    void getClientesConFallbackParaCategorizarDebeDevolverPrimeroOllamaStatelessYLuegoGeminiStateless() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.of(chatClientGemini),
                Optional.of(chatClientStatelessOllama),
                Optional.of(chatClientStatelessGemini),
                true
        );
        router.registrarClientes();

        List<ChatClient> cadena = router.getClientesConFallback(TaskType.CATEGORIZAR_GASTO);

        assertThat(cadena).containsExactly(chatClientStatelessOllama, chatClientStatelessGemini);
        assertThat(router.getCliente(TaskType.CATEGORIZAR_GASTO)).isSameAs(chatClientStatelessOllama);
    }

    @Test
    void getClientesConFallbackParaCategorizarSinGeminiDebeDevolverSoloOllamaStateless() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.empty(),
                Optional.of(chatClientStatelessOllama),
                Optional.empty(),
                true
        );
        router.registrarClientes();

        List<ChatClient> cadena = router.getClientesConFallback(TaskType.CATEGORIZAR_GASTO);

        assertThat(cadena).containsExactly(chatClientStatelessOllama);
    }

    @Test
    void getClientesConFallbackDebeLanzarProveedorNoDisponibleCuandoNoHayClienteParaAsesor() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.empty(),
                Optional.of(chatClientStatelessOllama),
                Optional.empty(),
                true
        );
        router.registrarClientes();

        assertThatThrownBy(() -> router.getClientesConFallback(TaskType.ASESOR_FINANCIERO))
                .isInstanceOf(ProveedorNoDisponibleException.class);
    }

    @Test
    void getClienteParaAnalizarDocumentoDebeUsarGeminiStateless() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.of(chatClientGemini),
                Optional.of(chatClientStatelessOllama),
                Optional.of(chatClientStatelessGemini),
                true
        );
        router.registrarClientes();

        assertThat(router.getCliente(TaskType.ANALIZAR_DOCUMENTO)).isSameAs(chatClientStatelessGemini);
        assertThat(router.getClientesConFallback(TaskType.ANALIZAR_DOCUMENTO))
                .containsExactly(chatClientStatelessGemini);
    }

    @Test
    void getClienteParaAnalizarDocumentoSinGeminiDebeLanzarProveedorNoDisponible() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.empty(),
                Optional.of(chatClientStatelessOllama),
                Optional.empty(),
                true
        );
        router.registrarClientes();

        assertThatThrownBy(() -> router.getCliente(TaskType.ANALIZAR_DOCUMENTO))
                .isInstanceOf(ProveedorNoDisponibleException.class);
    }

    @Test
    void cuandoOllamaEstaDeshabilitadoTodasLasTareasSeEnrutanAGeminiSinUsarOllama() {
        ModelRouter router = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.of(chatClientGemini),
                Optional.of(chatClientStatelessOllama),
                Optional.of(chatClientStatelessGemini),
                false
        );
        router.registrarClientes();

        assertThat(router.getCliente(TaskType.CHAT_SIMPLE)).isSameAs(chatClientGemini);
        assertThat(router.getCliente(TaskType.ASESOR_FINANCIERO)).isSameAs(chatClientGemini);
        assertThat(router.getCliente(TaskType.CATEGORIZAR_GASTO)).isSameAs(chatClientStatelessGemini);
        assertThat(router.getCliente(TaskType.ANALIZAR_DOCUMENTO)).isSameAs(chatClientStatelessGemini);

        assertThat(router.getClientesConFallback(TaskType.CHAT_SIMPLE)).containsExactly(chatClientGemini);
        assertThat(router.getClientesConFallback(TaskType.CATEGORIZAR_GASTO)).containsExactly(chatClientStatelessGemini);
        assertThat(router.getClientesConFallback(TaskType.ASESOR_FINANCIERO)).containsExactly(chatClientGemini);
        assertThat(router.getClientesConFallback(TaskType.ANALIZAR_DOCUMENTO)).containsExactly(chatClientStatelessGemini);
    }

    @Test
    void cuandoClientesOllamaSonVaciosTodasLasTareasSeEnrutanAGeminiSinExcepciones() {
        ModelRouter router = new ModelRouter(
                Optional.empty(),
                Optional.of(chatClientGemini),
                Optional.empty(),
                Optional.of(chatClientStatelessGemini),
                true
        );
        router.registrarClientes();

        assertThat(router.getCliente(TaskType.CHAT_SIMPLE)).isSameAs(chatClientGemini);
        assertThat(router.getCliente(TaskType.ASESOR_FINANCIERO)).isSameAs(chatClientGemini);
        assertThat(router.getCliente(TaskType.CATEGORIZAR_GASTO)).isSameAs(chatClientStatelessGemini);
        assertThat(router.getCliente(TaskType.ANALIZAR_DOCUMENTO)).isSameAs(chatClientStatelessGemini);
    }
}
