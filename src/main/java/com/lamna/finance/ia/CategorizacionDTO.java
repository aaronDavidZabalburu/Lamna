package com.lamna.finance.ia;

import com.lamna.finance.entity.CategoriaTransaccion;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

@Builder
public record CategorizacionDTO(
        @NotNull
        CategoriaTransaccion categoria,

        @DecimalMin("0.0")
        @DecimalMax("1.0")
        double nivelConfianza,

        @NotBlank
        String justificacion
) {
}
