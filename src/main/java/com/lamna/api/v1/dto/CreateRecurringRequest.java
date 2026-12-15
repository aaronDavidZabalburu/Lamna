package com.lamna.api.v1.dto;

import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

public record CreateRecurringRequest(
        @NotNull(message = "La cuenta es obligatoria")
        UUID accountId,

        @NotBlank(message = "El concepto es obligatorio")
        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concept,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser mayor que 0")
        BigDecimal amount,

        @NotNull(message = "El tipo es obligatorio")
        TipoTransaccion type,

        @Size(max = 60, message = "La categoría no puede superar los 60 caracteres")
        String category,

        @NotNull(message = "La frecuencia es obligatoria")
        FrecuenciaProgramada frequency,

        @NotNull(message = "El día de ejecución es obligatorio")
        @Min(value = 1, message = "El día debe estar entre 1 y 31")
        @Max(value = 31, message = "El día debe estar entre 1 y 31")
        Integer dayOfExecution,

        @Min(value = 1, message = "El mes debe estar entre 1 y 12")
        @Max(value = 12, message = "El mes debe estar entre 1 y 12")
        Integer monthOfExecution
) {
}
