package com.lamna.shared.exception;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.Builder;

@Builder
public record ErrorResponseDTO(
        @Positive
        int status,

        @NotBlank
        String error,

        @NotBlank
        String message,

        @NotBlank
        String path
) {
}
