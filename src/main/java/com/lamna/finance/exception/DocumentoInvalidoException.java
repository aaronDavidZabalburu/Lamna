package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

public class DocumentoInvalidoException extends LamnaException {

    public DocumentoInvalidoException(String message) {
        super(message);
    }

    public DocumentoInvalidoException(String message, Throwable cause) {
        super(message, cause);
    }
}
