package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.entity.CategoriaUsuario;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.repository.CategoriaUsuarioRepository;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CategoriaService;
import com.lamna.shared.AsesorProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.web.client.ResourceAccessException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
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

    @Mock
    private CategoriaUsuarioRepository categoriaUsuarioRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private TransaccionProgramadaRepository transaccionProgramadaRepository;

    private AnalisisTransaccionService service;

    @BeforeEach
    void setUp() {
        ModelRouter modelRouter = new ModelRouter(
                Optional.of(chatClientSimple),
                Optional.empty(),
                Optional.of(ollamaClient),
                Optional.of(geminiClient),
                true
        );

        AsesorProperties asesorProperties = AsesorProperties.builder()
                .rol("asesor")
                .nombre("Lamna AI")
                .idioma("es")
                .longitudMaximaPalabras(500)
                .temasPermitidos(List.of("categorizacion"))
                .systemPrompts(Map.of("categorizador", "Eres un categorizador financiero."))
                .build();

        CategoriaService categoriaService = new CategoriaService(
                categoriaUsuarioRepository,
                usuarioRepository,
                cuentaRepository,
                transaccionRepository,
                transaccionProgramadaRepository
        );

        service = new AnalisisTransaccionService(modelRouter, asesorProperties, categoriaService);
    }

    @Test
    @SuppressWarnings("unchecked")
    void debeHacerFallbackASegundoClienteCuandoOllamaLanzaResourceAccessException() {
        CategorizacionDTO esperado = CategorizacionDTO.builder()
                .categoria("SUPERMERCADO")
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
    void debeInyectarCategoriasPersonalizadasDelUsuarioEnPromptYAceptarlas() {
        UUID usuarioId = UUID.randomUUID();
        when(categoriaUsuarioRepository.existsByUsuarioId(usuarioId)).thenReturn(true);
        when(categoriaUsuarioRepository.findByUsuarioIdOrderBySistemaDescNombreAsc(usuarioId)).thenReturn(List.of(
                CategoriaUsuario.builder().id(UUID.randomUUID()).clave("GIMNASIO").nombre("Gimnasio").icono("fitness_center").colorHex("#38BDF8").sistema(false).build(),
                CategoriaUsuario.builder().id(UUID.randomUUID()).clave("OTROS").nombre("Otros").icono("more_horiz").colorHex("#94A3B8").sistema(true).build()
        ));

        CategorizacionDTO respuestaIa = CategorizacionDTO.builder()
                .categoria("gimnasio")
                .nivelConfianza(0.92)
                .justificacion("Cuota mensual del centro deportivo.")
                .build();

        when(ollamaClient.prompt()).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.system(anyString())).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.user(any(Consumer.class))).thenReturn(ollamaRequestSpec);
        when(ollamaRequestSpec.call()).thenReturn(ollamaCallSpec);
        when(ollamaCallSpec.entity(CategorizacionDTO.class)).thenReturn(respuestaIa);

        CategorizacionDTO resultado = service.categorizar(usuarioId, "Cuota Basic-Fit", TipoTransaccion.GASTO);

        assertThat(resultado.categoria()).isEqualTo("GIMNASIO");

        ArgumentCaptor<String> promptCaptor = ArgumentCaptor.forClass(String.class);
        verify(ollamaRequestSpec).system(promptCaptor.capture());
        assertThat(promptCaptor.getValue()).contains("GIMNASIO (Gimnasio)");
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
