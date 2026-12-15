package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/**
 * Aportación (positiva) o retirada (negativa) de una meta de ahorro.
 * El resultado nunca baja de 0 ni supera el objetivo por mucho:
 * se recorta a [0, objetivo * 2] para permitir pasarse un poco.
 */
public record ContributeGoalRequest(
        @NotNull(message = "El importe es obligatorio")
        BigDecimal amount
) {
}
