package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UpsertBudgetRequest(
        @NotBlank(message = "La categoría es obligatoria")
        @Size(max = 60, message = "La categoría no puede superar los 60 caracteres")
        String category,

        @NotNull(message = "El límite mensual es obligatorio")
        @Positive(message = "El límite mensual debe ser mayor que 0")
        BigDecimal monthlyLimit
) {
}
