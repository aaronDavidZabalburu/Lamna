package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.ContributeGoalRequest;
import com.lamna.api.v1.dto.CreateGoalRequest;
import com.lamna.api.v1.dto.GoalResponse;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.entity.MetaAhorro;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.MetaNoEncontradaException;
import com.lamna.finance.repository.MetaAhorroRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Metas de ahorro (v3, Bloque 4): objetivos con progreso y aportaciones.
 * Marcador de progreso; no mueve dinero entre cuentas.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/goals")
@RequiredArgsConstructor
public class GoalApiController {

    private final CurrentUserResolver currentUserResolver;
    private final MetaAhorroRepository metaRepository;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<GoalResponse>> listGoals(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        List<GoalResponse> goals = metaRepository
                .findByUsuarioIdOrderByFechaObjetivoAscNombreAsc(usuario.getId()).stream()
                .map(GoalResponse::from)
                .toList();
        return ResponseEntity.ok(goals);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<GoalResponse> createGoal(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateGoalRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/goals para {}: '{}'", usuario.getEmail(), request.name());

        MetaAhorro meta = MetaAhorro.builder()
                .usuario(usuario)
                .nombre(request.name().trim())
                .icono(request.icon() == null || request.icon().isBlank() ? "savings" : request.icon())
                .colorHex(request.colorHex() == null || request.colorHex().isBlank()
                        ? "#6D28D9" : request.colorHex())
                .objetivo(request.targetAmount())
                .ahorrado(request.savedAmount() == null ? BigDecimal.ZERO : request.savedAmount())
                .fechaObjetivo(request.targetDate())
                .build();

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(GoalResponse.from(metaRepository.save(meta)));
    }

    @PatchMapping("/{id}/contribute")
    @Transactional
    public ResponseEntity<GoalResponse> contribute(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id,
            @Valid @RequestBody ContributeGoalRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        MetaAhorro meta = metaRepository.findByIdAndUsuarioId(id, usuario.getId())
                .orElseThrow(() -> new MetaNoEncontradaException(id));

        BigDecimal nuevo = meta.getAhorrado().add(request.amount());
        if (nuevo.signum() < 0) {
            nuevo = BigDecimal.ZERO;
        }
        BigDecimal tope = meta.getObjetivo().multiply(BigDecimal.valueOf(2));
        if (nuevo.compareTo(tope) > 0) {
            nuevo = tope;
        }
        meta.setAhorrado(nuevo);

        return ResponseEntity.ok(GoalResponse.from(metaRepository.save(meta)));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> deleteGoal(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        MetaAhorro meta = metaRepository.findByIdAndUsuarioId(id, usuario.getId())
                .orElseThrow(() -> new MetaNoEncontradaException(id));
        metaRepository.delete(meta);
        return ResponseEntity.noContent().build();
    }
}
