package com.lamna.finance.dto;

import lombok.Builder;

import java.util.List;

@Builder
public record CategoriasCatalogoResponseDTO(
        List<CategoriaResponseDTO> categorias,
        List<String> iconosDisponibles
) {
}
