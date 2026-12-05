package com.lamna.finance.exception;

import com.lamna.shared.exception.LamnaException;

public class BancoInvalidoException extends LamnaException {

    public BancoInvalidoException(String bankCode) {
        super("El código de banco '" + bankCode + "' no existe en el catálogo soportado");
    }
}
