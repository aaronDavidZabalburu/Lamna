package com.lamna.chat.dto;

import lombok.Builder;

@Builder
public record MensajeHistorialDTO(
        String rol,
        String contenido
) {
}
