package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CreateTransferRequest(
        @NotNull(message = "La cuenta de origen es obligatoria")
        UUID sourceAccountId,

        @NotNull(message = "La cuenta de destino es obligatoria")
        UUID targetAccountId,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser estrictamente positivo")
        BigDecimal amount,

        @Size(max = 180, message = "El concepto no puede superar los 180 caracteres")
        String concept,

        @PastOrPresent(message = "La fecha de la transferencia no puede ser posterior a hoy")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate date
) {
}
