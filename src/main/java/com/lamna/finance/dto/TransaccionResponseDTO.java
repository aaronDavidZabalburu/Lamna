package com.lamna.finance.dto;

import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Builder
public record TransaccionResponseDTO(
        @NotNull
        UUID id,

        @NotBlank
        String concepto,

        @NotNull
        @Positive
        BigDecimal importe,

        @NotNull
        TipoTransaccion tipo,

        @NotNull
        CategoriaTransaccion categoria,

        @NotNull
        LocalDateTime fecha,

        @NotNull
        UUID cuentaId,

        String cuentaNombre
) {
}
