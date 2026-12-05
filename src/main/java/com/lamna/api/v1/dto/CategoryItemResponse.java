package com.lamna.api.v1.dto;

import java.util.UUID;

public record CategoryItemResponse(
        UUID id,
        String key,
        String name,
        String icon,
        String colorHex,
        boolean system
) {
}
