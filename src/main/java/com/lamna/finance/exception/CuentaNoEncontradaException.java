package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.util.UUID;

public class CuentaNoEncontradaException extends LamnaException {

    public CuentaNoEncontradaException(UUID id) {
        super("Cuenta no encontrada con ID: " + id);
    }

    public CuentaNoEncontradaException(String message) {
        super(message);
    }

    public CuentaNoEncontradaException(String message, Throwable cause) {
        super(message, cause);
    }
}
