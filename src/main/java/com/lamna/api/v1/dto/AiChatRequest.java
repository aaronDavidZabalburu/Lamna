package com.lamna.api.v1.dto;

import com.lamna.chat.routing.TaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AiChatRequest(
        @NotBlank(message = "El mensaje es obligatorio")
        @Size(max = 2000, message = "El mensaje no puede superar los 2000 caracteres")
        String message,

        @Size(max = 100, message = "El identificador de conversación no puede superar los 100 caracteres")
        String conversationId,

        TaskType mode
) {
}
