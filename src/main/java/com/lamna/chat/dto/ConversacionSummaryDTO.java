package com.lamna.chat.dto;

import lombok.Builder;

import java.time.LocalDateTime;

@Builder
public record ConversacionSummaryDTO(
        String id,
        String titulo,
        LocalDateTime updatedAt,
        int totalMensajes
) {
}
