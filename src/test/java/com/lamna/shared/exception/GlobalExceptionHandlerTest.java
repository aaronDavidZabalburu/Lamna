package com.lamna.shared.exception;

import com.lamna.chat.exception.ConversacionNoEncontradaException;
import com.lamna.finance.dto.PeriodoFiltro;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.DocumentoInvalidoException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void resourceAccessExceptionDebeDevolver503ConMensajeLimpioSinFiltrarIpsNiPuertos() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/analisis/categorizar");
        ResourceAccessException ex = new ResourceAccessException(
                "I/O error on POST request for \"http://185.193.11.153:11434/api/chat\": Connection refused"
        );

        ResponseEntity<ErrorResponseDTO> response = handler.handleRestClientException(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_JSON);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(503);
        assertThat(response.getBody().path()).isEqualTo("/api/analisis/categorizar");
        assertThat(response.getBody().message())
                .isNotBlank()
                .doesNotContain("185.193.11.153")
                .doesNotContain("11434")
                .doesNotContain("http://")
                .doesNotContain("Connection refused");
    }

    @Test
    void methodArgumentTypeMismatchEnEnumDebeDevolver400ConErrorResponseLimpio() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/finanzas/resumen");
        MethodArgumentTypeMismatchException ex = new MethodArgumentTypeMismatchException(
                "ANUAL",
                PeriodoFiltro.class,
                "periodo",
                (MethodParameter) null,
                new IllegalArgumentException("No enum constant PeriodoFiltro.ANUAL")
        );

        ResponseEntity<ErrorResponseDTO> response = handler.handleTypeMismatch(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_JSON);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(400);
        assertThat(response.getBody().error()).isEqualTo("Bad Request");
        assertThat(response.getBody().path()).isEqualTo("/api/finanzas/resumen");
        assertThat(response.getBody().message())
                .contains("periodo")
                .contains("DIA", "SEMANA", "MES")
                .doesNotContain("com.lamna");
    }

    @Test
    void methodArgumentTypeMismatchEnFechaYUuidDebeDevolver400ConErrorResponseLimpio() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/finanzas/resumen");

        MethodArgumentTypeMismatchException exFecha = new MethodArgumentTypeMismatchException(
                "2026-99-99",
                LocalDate.class,
                "fecha",
                (MethodParameter) null,
                new IllegalArgumentException("Invalid date")
        );
        ResponseEntity<ErrorResponseDTO> respFecha = handler.handleTypeMismatch(exFecha, request);

        assertThat(respFecha.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(respFecha.getBody()).isNotNull();
        assertThat(respFecha.getBody().status()).isEqualTo(400);
        assertThat(respFecha.getBody().message()).contains("fecha").contains("yyyy-MM-dd");

        MethodArgumentTypeMismatchException exUuid = new MethodArgumentTypeMismatchException(
                "no-es-uuid",
                UUID.class,
                "cuentaId",
                (MethodParameter) null,
                new IllegalArgumentException("Invalid UUID")
        );
        ResponseEntity<ErrorResponseDTO> respUuid = handler.handleTypeMismatch(exUuid, request);

        assertThat(respUuid.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(respUuid.getBody()).isNotNull();
        assertThat(respUuid.getBody().status()).isEqualTo(400);
        assertThat(respUuid.getBody().message()).contains("cuentaId").contains("UUID");
    }

    @Test
    void fechaTransaccionInvalidaExceptionDebeDevolver400BadRequest() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/finanzas/transacciones");
        LocalDate manana = LocalDate.now().plusDays(1);
        FechaTransaccionInvalidaException ex = new FechaTransaccionInvalidaException(manana);

        ResponseEntity<ErrorResponseDTO> response = handler.handleLamnaException(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(400);
        assertThat(response.getBody().path()).isEqualTo("/api/finanzas/transacciones");
        assertThat(response.getBody().message()).contains(manana.toString());
    }

    @Test
    void excepcionesFase12DebenMapearCodigosHttpCorrectos() {
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/chat/documento");

        assertThat(handler.handleLamnaException(new CuentaCompartidaException("Código inválido"), req).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(handler.handleLamnaException(new DocumentoInvalidoException("MIME no válido"), req).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(handler.handleLamnaException(new ConversacionNoEncontradaException("conv-404"), req).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.handleMaxUploadSize(new MaxUploadSizeExceededException(10_485_760L), req).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
