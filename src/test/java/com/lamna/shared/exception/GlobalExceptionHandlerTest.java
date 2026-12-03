package com.lamna.shared.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.ResourceAccessException;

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
}
