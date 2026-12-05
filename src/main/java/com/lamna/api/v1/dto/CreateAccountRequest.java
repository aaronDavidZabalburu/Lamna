package com.lamna.api.v1.dto;

import com.lamna.finance.entity.TipoCuenta;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateAccountRequest(
        @NotBlank(message = "El nombre de la cuenta es obligatorio")
        @Size(max = 100, message = "El nombre no puede superar los 100 caracteres")
        String name,

        @NotNull(message = "El tipo de cuenta es obligatorio")
        TipoCuenta type,

        @NotNull(message = "El saldo inicial es obligatorio")
        @PositiveOrZero(message = "El saldo inicial no puede ser negativo")
        BigDecimal balance,

        @Size(max = 40, message = "El código de banco no puede superar los 40 caracteres")
        String bankCode
) {
}
