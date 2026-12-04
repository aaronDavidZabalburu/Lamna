package com.lamna.finance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;

@Builder
public record EvolucionTemporalDTO(
        @NotBlank
        String etiqueta,

        @NotNull
        LocalDate fecha,

        @NotNull
        @PositiveOrZero
        BigDecimal ingresos,

        @NotNull
        @PositiveOrZero
        BigDecimal gastos
) {
}
