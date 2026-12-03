package com.lamna.shared;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lamna.chat.config.AsesorInfoDTO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class InfoControllerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void obtenerInfoDebeDevolverSoloMetadatosPublicosSinFugasDeConfiguracion() throws Exception {
        AsesorProperties asesor = AsesorProperties.builder()
                .rol("asesor")
                .nombre("Lamna AI")
                .idioma("es")
                .longitudMaximaPalabras(500)
                .temasPermitidos(List.of("ahorro", "presupuesto", "inversion"))
                .systemPrompts(Map.of(
                        "asesor", "INSTRUCCION_SECRETA_ASESOR",
                        "categorizador", "INSTRUCCION_SECRETA_CATEGORIZADOR"
                ))
                .build();

        LamnaProperties lamnaProperties = LamnaProperties.builder()
                .ollamaUrl("http://185.193.11.153:11434")
                .geminiConfigured(true)
                .asesor(asesor)
                .build();

        InfoController controller = new InfoController(lamnaProperties);

        ResponseEntity<AsesorInfoDTO> response = controller.obtenerInfo();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().nombre()).isEqualTo("Lamna AI");
        assertThat(response.getBody().idioma()).isEqualTo("es");
        assertThat(response.getBody().longitudMaximaPalabras()).isEqualTo(500);
        assertThat(response.getBody().temasPermitidos()).containsExactly("ahorro", "presupuesto", "inversion");

        String json = objectMapper.writeValueAsString(response.getBody());
        assertThat(json)
                .doesNotContain("ollamaUrl")
                .doesNotContain("185.193.11.153")
                .doesNotContain("11434")
                .doesNotContain("systemPrompts")
                .doesNotContain("INSTRUCCION_SECRETA_ASESOR")
                .doesNotContain("INSTRUCCION_SECRETA_CATEGORIZADOR");
    }
}
