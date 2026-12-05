package com.lamna.api.v1.dto;

import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record UpdateTransactionRequest(
        @NotNull(message = "El identificador de la cuenta es obligatorio")
        UUID accountId,

        @NotBlank(message = "El concepto de la transacción es obligatorio")
        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concept,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser estrictamente positivo")
        BigDecimal amount,

        @NotNull(message = "El tipo de transacción es obligatorio")
        TipoTransaccion type,

        @Size(max = 60, message = "La categoría no puede superar los 60 caracteres")
        String category,

        @PastOrPresent(message = "La fecha de la transacción no puede ser posterior a hoy")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate date
) {
}
