package com.lamna.api.v1.dto;

import java.time.LocalDateTime;

public record AiMessageResponse(
        String role,
        String content,
        String attachmentName,
        LocalDateTime createdAt
) {
}
