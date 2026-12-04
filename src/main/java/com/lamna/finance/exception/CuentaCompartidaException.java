package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

public class CuentaCompartidaException extends LamnaException {

    public CuentaCompartidaException(String message) {
        super(message);
    }

    public CuentaCompartidaException(String message, Throwable cause) {
        super(message, cause);
    }
}
