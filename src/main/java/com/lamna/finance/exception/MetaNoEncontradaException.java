package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

import java.util.UUID;

public class MetaNoEncontradaException extends LamnaException {

    public MetaNoEncontradaException(UUID id) {
        super("Meta de ahorro no encontrada con ID: " + id);
    }
}
