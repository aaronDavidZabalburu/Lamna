package com.lamna.finance.dto;

import com.lamna.finance.entity.CategoriaTransaccion;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Builder;

import java.math.BigDecimal;

@Builder
public record GastoPorCategoriaDTO(
        @NotNull
        CategoriaTransaccion categoria,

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
