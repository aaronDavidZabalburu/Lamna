package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.exception.DocumentoInvalidoException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.mock.web.MockMultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalisisDocumentoServiceTest {

    @Mock
    private ModelRouter modelRouter;

    @Mock
    private ChatClient geminiStateless;

    @Mock
    private ChatClient.ChatClientRequestSpec requestSpec;

    @Mock
    private ChatClient.CallResponseSpec callSpec;

    private AnalisisDocumentoService service;

    @BeforeEach
    void setUp() {
        service = new AnalisisDocumentoService(modelRouter);
    }

    @Test
    @SuppressWarnings("unchecked")
    void analizarDocumentoDebeExtraerFacturaValidaYNormalizarDatos() {
        MockMultipartFile archivo = new MockMultipartFile(
                "archivo", "ticket.jpg", "image/jpeg", new byte[]{1, 2, 3, 4});
        DocumentoExtraccionDTO crudo = DocumentoExtraccionDTO.builder()
                .esDocumentoFinanciero(true)
                .concepto("  Mercadona Compra Semanal  ")
                .importe(new BigDecimal("-42.5"))
                .tipo(TipoTransaccion.GASTO)
                .categoria(CategoriaTransaccion.SUPERMERCADO)
                .fechaDetectada(LocalDate.now().minusDays(2))
                .nivelConfianza(0.94)
                .justificacion("Ticket de supermercado con total claro.")
                .build();

        when(modelRouter.getCliente(TaskType.ANALIZAR_DOCUMENTO)).thenReturn(geminiStateless);
        when(geminiStateless.prompt()).thenReturn(requestSpec);
        when(requestSpec.system(anyString())).thenReturn(requestSpec);
        when(requestSpec.user(any(Consumer.class))).thenReturn(requestSpec);
        when(requestSpec.call()).thenReturn(callSpec);
        when(callSpec.entity(DocumentoExtraccionDTO.class)).thenReturn(crudo);

        DocumentoExtraccionDTO resultado = service.analizarDocumento(archivo);

        assertThat(resultado.esDocumentoFinanciero()).isTrue();
        assertThat(resultado.concepto()).isEqualTo("Mercadona Compra Semanal");
        assertThat(resultado.importe()).isEqualByComparingTo("42.50");
        assertThat(resultado.categoria()).isEqualTo(CategoriaTransaccion.SUPERMERCADO);
        assertThat(resultado.fechaDetectada()).isEqualTo(LocalDate.now().minusDays(2));
        assertThat(resultado.nivelConfianza()).isEqualTo(0.94);
    }

    @Test
    @SuppressWarnings("unchecked")
    void analizarDocumentoDebeAjustarFechaFuturaAHoy() {
        MockMultipartFile archivo = new MockMultipartFile(
                "archivo", "factura.pdf", "application/pdf", new byte[]{10, 20, 30});
        LocalDate fechaFutura = LocalDate.now().plusDays(15);
        DocumentoExtraccionDTO crudo = DocumentoExtraccionDTO.builder()
                .esDocumentoFinanciero(true)
                .concepto("Alquiler")
                .importe(new BigDecimal("950.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria(CategoriaTransaccion.HOGAR)
                .fechaDetectada(fechaFutura)
                .nivelConfianza(1.4)
                .justificacion("Recibo de alquiler.")
                .build();

        when(modelRouter.getCliente(TaskType.ANALIZAR_DOCUMENTO)).thenReturn(geminiStateless);
        when(geminiStateless.prompt()).thenReturn(requestSpec);
        when(requestSpec.system(anyString())).thenReturn(requestSpec);
        when(requestSpec.user(any(Consumer.class))).thenReturn(requestSpec);
        when(requestSpec.call()).thenReturn(callSpec);
        when(callSpec.entity(DocumentoExtraccionDTO.class)).thenReturn(crudo);

        DocumentoExtraccionDTO resultado = service.analizarDocumento(archivo);

        assertThat(resultado.fechaDetectada()).isEqualTo(LocalDate.now());
        assertThat(resultado.nivelConfianza()).isEqualTo(1.0);
    }

    @Test
    void analizarDocumentoDebeRechazarArchivoVacioOMimeNoSoportado() {
        MockMultipartFile vacio = new MockMultipartFile("archivo", "vacio.jpg", "image/jpeg", new byte[0]);
        MockMultipartFile txt = new MockMultipartFile("archivo", "notas.txt", "text/plain", "hola".getBytes());

        assertThatThrownBy(() -> service.analizarDocumento(vacio))
                .isInstanceOf(DocumentoInvalidoException.class);

        assertThatThrownBy(() -> service.analizarDocumento(txt))
                .isInstanceOf(DocumentoInvalidoException.class)
                .hasMessageContaining("Formato no soportado");
    }

    @Test
    void analizarDocumentoDebeLanzarProveedorNoDisponibleCuandoNoHayGemini() {
        when(modelRouter.getCliente(TaskType.ANALIZAR_DOCUMENTO))
                .thenThrow(new ProveedorNoDisponibleException(TaskType.ANALIZAR_DOCUMENTO));

        MockMultipartFile png = new MockMultipartFile("archivo", "ticket.png", "image/png", new byte[]{1, 2});

        assertThatThrownBy(() -> service.analizarDocumento(png))
                .isInstanceOf(ProveedorNoDisponibleException.class);
    }
}
