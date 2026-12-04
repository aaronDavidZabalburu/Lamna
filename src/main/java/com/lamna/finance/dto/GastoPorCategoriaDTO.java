package com.lamna.finance.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Builder;

import java.math.BigDecimal;

@Builder
public record GastoPorCategoriaDTO(
        @NotBlank
        String categoria,

        @NotNull
        @PositiveOrZero
        BigDecimal total,

        @PositiveOrZero
        long cantidad,

        @DecimalMin("0.0")
        @DecimalMax("100.0")
        double porcentaje
) {
}
