package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.shared.AsesorProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.web.client.ResourceAccessException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalisisTransaccionServiceTest {

    @Mock
    private ChatClient chatClientSimple;

    @Mock
    private ChatClient ollamaClient;

    @Mock
    private ChatClient.ChatClientRequestSpec ollamaRequestSpec;

    @Mock
    private ChatClient.CallResponseSpec ollamaCallSpec;

    @Mock
    private ChatClient geminiClient;

    @Mock
    private ChatClient.ChatClientRequestSpec geminiRequestSpec;

    @Mock
    private ChatClient.CallResponseSpec geminiCallSpec;

    private AnalisisTransaccionService service;

    @BeforeEach
    void setUp() {
        ModelRouter modelRouter = new ModelRouter(
                chatClientSimple,
                Optional.empty(),
                ollamaClient,
                Optional.of(geminiClient)
        );

        AsesorProperties asesorProperties = AsesorProperties.builder()
                .rol("asesor")
                .nombre("Lamna AI")
                .idioma("es")
                .longitudMaximaPalabras(500)
                .temasPermitidos(List.of("categorizacion"))
                .systemPrompts(Map.of("categorizador", "Eres un categorizador financiero."))
                .build();

        service = new AnalisisTransaccionService(modelRouter, asesorProperties);
    }

    @Test
    @SuppressWarnings("unchecked")
    void debeHacerFallbackASegundoClienteCuandoOllamaLanzaResourceAccessException() {
        CategorizacionDTO esperado = CategorizacionDTO.builder()
                .categoria(CategoriaTransaccion.SUPERMERCADO)
                .nivelConfianza(0.95)
                .justificacion("Compra habitual de alimentación en supermercado.")
                .build();

        when(ollamaClient.prompt()).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.system(anyString())).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.user(any(Consumer.class))).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.call()).thenReturn(ollamaCallSpec);
        when(ollamaCallSpec.entity(CategorizacionDTO.class))
                .thenThrow(new ResourceAccessException("I/O error on POST request for \"http://185.193.11.153:11434/api/chat\": Connection refused"));

        when(geminiClient.prompt()).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.system(anyString())).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.user(any(Consumer.class))).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.call()).thenReturn(geminiCallSpec);
        when(geminiCallSpec.entity(CategorizacionDTO.class)).thenReturn(esperado);

        CategorizacionDTO resultado = service.categorizar("Compra semanal Mercadona", TipoTransaccion.GASTO);

        assertThat(resultado).isEqualTo(esperado);
        verify(ollamaCallSpec).entity(CategorizacionDTO.class);
        verify(geminiCallSpec).entity(CategorizacionDTO.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void debeLanzarProveedorNoDisponibleCuandoFallanTodosLosClientes() {
        when(ollamaClient.prompt()).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.system(anyString())).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.user(any(Consumer.class))).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.call()).thenThrow(new ResourceAccessException("Ollama caído"));

        when(geminiClient.prompt()).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.system(anyString())).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.user(any(Consumer.class))).thenReturn(geminiRequestSpec);
        when(geminiRequestSpec.call()).thenThrow(new RuntimeException("Gemini timeout"));

        assertThatThrownBy(() -> service.categorizar("Cena en restaurante", TipoTransaccion.GASTO))
                .isInstanceOf(ProveedorNoDisponibleException.class)
                .extracting(ex -> ((ProveedorNoDisponibleException) ex).getTarea())
                .isEqualTo(TaskType.CATEGORIZAR_GASTO);
    }
}
