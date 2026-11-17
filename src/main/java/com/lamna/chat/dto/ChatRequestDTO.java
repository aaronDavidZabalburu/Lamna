package com.lamna.chat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record ChatRequestDTO(
        @NotBlank(message = "El mensaje es obligatorio")
        @Size(max = 2000, message = "El mensaje no puede superar los 2000 caracteres")
        String mensaje,

        @Size(max = 100, message = "El identificador de conversación no puede superar los 100 caracteres")
        String conversationId
) {
}
