package com.lamna.chat.dto;

import lombok.Builder;

@Builder
public record ChatResponseDTO(
        String respuesta,
        String modeloUsado,
        String conversationId
) {
}
