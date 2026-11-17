package com.lamna.shared;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Builder;

import java.util.List;
import java.util.Map;

@Builder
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
