package com.lamna.api.v1.dto;

public record AiDocumentResponse(
        String conversationId,
        String fileName,
        AiDocumentExtraction extraction
) {
}
