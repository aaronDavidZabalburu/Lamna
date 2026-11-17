package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.math.BigDecimal;
import java.util.UUID;

public class SaldoInsuficienteException extends LamnaException {

    public SaldoInsuficienteException(UUID cuentaId, BigDecimal saldoActual, BigDecimal importeRequerido) {
        super(String.format(
                "Saldo insuficiente en la cuenta %s. Saldo disponible: %s, importe requerido: %s",
                cuentaId, saldoActual, importeRequerido
        ));
    }

    public SaldoInsuficienteException(String message) {
        super(message);
    }

    public SaldoInsuficienteException(String message, Throwable cause) {
        super(message, cause);
    }
}
