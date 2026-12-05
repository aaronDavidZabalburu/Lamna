package com.lamna.shared.exception;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.Builder;

import java.time.Instant;
import java.util.Collections;
import java.util.Map;

@Builder
public record ErrorResponseDTO(
        Instant timestamp,

        @Positive
        int status,

        @NotBlank
        String error,

        @NotBlank
        String message,

        @NotBlank
        String path,

        Map<String, String> fieldErrors
) {
    public ErrorResponseDTO {
        if (timestamp == null) {
            timestamp = Instant.now();
        }
        if (fieldErrors == null) {
            fieldErrors = Collections.emptyMap();
        } else {
            fieldErrors = Collections.unmodifiableMap(fieldErrors);
        }
    }
}
