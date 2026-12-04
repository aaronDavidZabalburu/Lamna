package com.lamna.finance.dto;

import lombok.Builder;

import java.util.UUID;

@Builder
public record CategoriaResponseDTO(
        UUID id,
        String clave,
        String nombre,
        String icono,
        String colorHex,
        boolean sistema
) {
}
