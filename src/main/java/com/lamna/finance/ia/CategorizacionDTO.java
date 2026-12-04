package com.lamna.finance.ia;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import lombok.Builder;

@Builder
public record CategorizacionDTO(
        @NotBlank
        String categoria,

        @DecimalMin("0.0")
        @DecimalMax("1.0")
        double nivelConfianza,

        @NotBlank
        String justificacion
) {
}
