package com.lamna.finance.dto;

import com.lamna.finance.entity.TipoCuenta;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.math.BigDecimal;
import java.util.UUID;

@Builder
public record CuentaResponseDTO(
        @NotNull
        UUID id,

        @NotBlank
        String nombre,

        @NotNull
        TipoCuenta tipo,

        @NotNull
        BigDecimal saldo,

        UUID usuarioId,

        String usuarioNombre
) {
}
