package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinAccountRequest(
        @NotBlank(message = "El código de invitación es obligatorio")
        @Size(max = 20, message = "El código de invitación no puede superar los 20 caracteres")
        String invitationCode
) {
}
