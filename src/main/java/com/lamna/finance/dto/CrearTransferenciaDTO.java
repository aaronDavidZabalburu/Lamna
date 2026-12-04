package com.lamna.finance.dto;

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
public record CrearTransferenciaDTO(
        @NotNull(message = "La cuenta de origen es obligatoria")
        UUID cuentaOrigenId,

        @NotNull(message = "La cuenta de destino es obligatoria")
        UUID cuentaDestinoId,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser estrictamente positivo")
        BigDecimal importe,

        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concepto,

        @PastOrPresent(message = "La fecha de la transferencia no puede ser posterior a hoy")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate fecha
) {
}
