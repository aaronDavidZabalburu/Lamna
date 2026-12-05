package com.lamna.api.v1.dto;

public record AiCategorizeResponse(
        String category,
        double confidence,
        String reason
) {
}
