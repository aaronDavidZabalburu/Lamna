package com.lamna.shared;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Builder
@Validated
@ConfigurationProperties(prefix = "lamna")
public record LamnaProperties(
        @NotBlank
        String ollamaUrl,

        boolean geminiConfigured,

        @NotNull
        @Valid
        AsesorProperties asesor
) {
}
