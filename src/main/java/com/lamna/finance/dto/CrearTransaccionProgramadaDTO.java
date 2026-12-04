package com.lamna.finance.dto;

import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Builder;

import java.math.BigDecimal;
import java.util.UUID;

@Builder
public record CrearTransaccionProgramadaDTO(
        @NotNull(message = "El identificador de la cuenta es obligatorio")
        UUID cuentaId,

        @NotBlank(message = "El concepto es obligatorio")
        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concepto,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser estrictamente positivo")
        BigDecimal importe,

        @NotNull(message = "El tipo de transacción es obligatorio")
        TipoTransaccion tipo,

        @Size(max = 60, message = "La categoría no puede superar los 60 caracteres")
        String categoria,

        @NotNull(message = "La frecuencia es obligatoria")
        FrecuenciaProgramada frecuencia,

        @NotNull(message = "El día de ejecución es obligatorio")
        @Min(value = 1, message = "El día de ejecución debe ser al menos 1")
        @Max(value = 31, message = "El día de ejecución no puede superar 31")
        Integer diaEjecucion,

        @Min(value = 1, message = "El mes de ejecución debe estar entre 1 y 12")
        @Max(value = 12, message = "El mes de ejecución debe estar entre 1 y 12")
        Integer mesEjecucion
) {
}
