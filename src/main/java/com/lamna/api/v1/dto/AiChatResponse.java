package com.lamna.api.v1.dto;

public record AiChatResponse(
        String reply,
        String modelUsed,
        String conversationId
) {
}
