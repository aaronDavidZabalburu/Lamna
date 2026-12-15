package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateGoalRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 80, message = "El nombre no puede superar los 80 caracteres")
        String name,

        @Size(max = 50, message = "El icono no puede superar los 50 caracteres")
        String icon,

        @Size(max = 16, message = "El color no puede superar los 16 caracteres")
        String colorHex,

        @NotNull(message = "El objetivo es obligatorio")
        @Positive(message = "El objetivo debe ser mayor que 0")
        BigDecimal targetAmount,

        @PositiveOrZero(message = "Lo ahorrado no puede ser negativo")
        BigDecimal savedAmount,

        LocalDate targetDate
) {
}
