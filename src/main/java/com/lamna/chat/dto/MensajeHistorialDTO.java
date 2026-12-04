package com.lamna.chat.dto;

import lombok.Builder;

import java.time.LocalDateTime;

@Builder
public record MensajeHistorialDTO(
        String rol,
        String contenido,
        String adjuntoNombre,
        LocalDateTime fecha
) {
}
