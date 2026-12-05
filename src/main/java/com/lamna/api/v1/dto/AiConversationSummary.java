package com.lamna.api.v1.dto;

import java.time.LocalDateTime;

public record AiConversationSummary(
        String id,
        String title,
        LocalDateTime updatedAt,
        int messageCount
) {
}
