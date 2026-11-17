package com.lamna.shared.exception;

public abstract class LamnaException extends RuntimeException {

    public LamnaException(String message) {
        super(message);
    }

    public LamnaException(String message, Throwable cause) {
        super(message, cause);
    }
}
