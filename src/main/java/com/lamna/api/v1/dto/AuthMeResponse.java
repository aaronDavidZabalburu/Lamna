package com.lamna.api.v1.dto;

import java.util.UUID;

public record AuthMeResponse(
        boolean authenticated,
        UUID id,
        String name,
        String email,
        String avatarUrl
) {
}
