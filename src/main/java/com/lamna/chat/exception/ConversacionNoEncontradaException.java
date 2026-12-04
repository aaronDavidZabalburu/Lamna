package com.lamna.chat.exception;

import com.lamna.shared.exception.LamnaException;

public class ConversacionNoEncontradaException extends LamnaException {

    public ConversacionNoEncontradaException(String conversationId) {
        super("Conversación no encontrada: " + conversationId);
    }
}
