package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.util.UUID;

public class TransaccionNoEncontradaException extends LamnaException {

    public TransaccionNoEncontradaException(UUID id) {
        super("Transacción no encontrada con ID: " + id);
    }

    public TransaccionNoEncontradaException(String message) {
        super(message);
    }

    public TransaccionNoEncontradaException(String message, Throwable cause) {
        super(message, cause);
    }
}
