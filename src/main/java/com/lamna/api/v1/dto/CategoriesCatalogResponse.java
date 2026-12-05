package com.lamna.api.v1.dto;

import java.util.List;

public record CategoriesCatalogResponse(
        List<CategoryItemResponse> categories,
        List<String> availableIcons
) {
}
