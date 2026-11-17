package com.lamna.shared;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Builder;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;
import java.util.Map;

/**
 * Bloque {@code lamna.asesor}. Se registra también como bean independiente
 * (vía {@code @ConfigurationPropertiesScan}) para poder inyectarlo directamente
 * en la configuración de los clientes de IA, además de seguir anidado en {@link LamnaProperties}.
 */
@Builder
@Validated
@ConfigurationProperties(prefix = "lamna.asesor")
public record AsesorProperties(
        @NotBlank
        String rol,

        @NotBlank
        String nombre,

        @NotBlank
        String idioma,

        @Positive
        int longitudMaximaPalabras,

        @NotEmpty
        @Size(min = 1)
        List<String> temasPermitidos,

        @NotEmpty
        @Size(min = 1)
        Map<String, String> systemPrompts
) {
}
