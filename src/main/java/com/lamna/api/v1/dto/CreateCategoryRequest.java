package com.lamna.api.v1.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateCategoryRequest(
        @NotBlank(message = "El nombre de la categoría es obligatorio")
        @Size(max = 60, message = "El nombre no puede superar los 60 caracteres")
        String name,

        @NotBlank(message = "El icono es obligatorio")
        @Size(max = 50, message = "El icono no puede superar los 50 caracteres")
        String icon,

        @Pattern(
                regexp = "^(#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}))?$",
                message = "El color debe ser un código hexadecimal válido (ej. #38BDF8)"
        )
        String colorHex
) {
}
