package com.lamna.finance.dto;

import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Builder;
import org.springframework.format.annotation.DateTimeFormat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Builder
public record CrearTransaccionDTO(
        @NotNull(message = "El identificador de la cuenta es obligatorio")
        UUID cuentaId,

        @NotBlank(message = "El concepto de la transacción es obligatorio")
        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concepto,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser estrictamente positivo")
        BigDecimal importe,

        @NotNull(message = "El tipo de transacción es obligatorio")
        TipoTransaccion tipo,

        @Size(max = 60, message = "La categoría no puede superar los 60 caracteres")
        String categoria,

        @PastOrPresent(message = "La fecha de la transacción no puede ser posterior a hoy")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate fecha
) {
}
