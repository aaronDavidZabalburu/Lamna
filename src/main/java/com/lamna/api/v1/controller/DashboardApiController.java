package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.DashboardResponse;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.api.v1.service.DashboardApiService;
import com.lamna.finance.entity.Usuario;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/v1/dashboard")
@RequiredArgsConstructor
public class DashboardApiController {

    private final CurrentUserResolver currentUserResolver;
    private final DashboardApiService dashboardApiService;

    @GetMapping
    public ResponseEntity<DashboardResponse> getDashboard(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/dashboard para {}", usuario.getEmail());
        return ResponseEntity.ok(dashboardApiService.getDashboard(usuario.getId()));
    }
}
