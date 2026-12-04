package com.lamna.finance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record CrearCategoriaDTO(
        @NotBlank(message = "El nombre de la categoría es obligatorio")
        @Size(max = 50, message = "El nombre no puede superar los 50 caracteres")
        String nombre,

        @NotBlank(message = "El icono es obligatorio")
        @Size(max = 50, message = "El icono no puede superar los 50 caracteres")
        String icono,

        @Size(max = 16, message = "El color hexadecimal no puede superar los 16 caracteres")
        String colorHex
) {
}
