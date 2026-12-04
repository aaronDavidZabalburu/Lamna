package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.util.UUID;

public class CategoriaNoEncontradaException extends LamnaException {

    public CategoriaNoEncontradaException(UUID id) {
        super("Categoría no encontrada con ID: " + id);
    }
}
