package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.util.UUID;

public class UsuarioNoEncontradoException extends LamnaException {

    public UsuarioNoEncontradoException(UUID id) {
        super("Usuario no encontrado con ID: " + id);
    }

    public UsuarioNoEncontradoException(String message) {
        super(message);
    }

    public UsuarioNoEncontradoException(String message, Throwable cause) {
        super(message, cause);
    }
}
