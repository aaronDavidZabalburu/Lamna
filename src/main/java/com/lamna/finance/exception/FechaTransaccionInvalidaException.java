package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.time.LocalDate;

public class FechaTransaccionInvalidaException extends LamnaException {

    public FechaTransaccionInvalidaException(LocalDate fecha) {
        super("La fecha de la transacción (" + fecha + ") no puede ser posterior a hoy");
    }

    public FechaTransaccionInvalidaException(String message) {
        super(message);
    }
}
