package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.AnalyticsPeriod;
import com.lamna.api.v1.dto.AnalyticsResponse;
import com.lamna.api.v1.service.AnalyticsApiService;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.entity.Usuario;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
public class AnalyticsApiController {

    private final CurrentUserResolver currentUserResolver;
    private final AnalyticsApiService analyticsApiService;

    @GetMapping
    public ResponseEntity<AnalyticsResponse> getAnalytics(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam(defaultValue = "month") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) UUID accountId
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        AnalyticsPeriod parsedPeriod = AnalyticsPeriod.fromParam(period);

        log.debug("GET /api/v1/analytics para {} (period={}, date={}, accountId={})",
                usuario.getEmail(), parsedPeriod.value(), date, accountId);

        AnalyticsResponse response = analyticsApiService.getAnalytics(
                usuario.getId(), parsedPeriod, date, accountId);
        return ResponseEntity.ok(response);
    }
}
