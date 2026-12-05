package com.lamna.api.v1.dto;

public record LogoutResponse(
        boolean authenticated,
        String message
) {
}
