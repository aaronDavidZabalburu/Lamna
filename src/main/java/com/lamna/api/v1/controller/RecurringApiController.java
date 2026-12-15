package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.CreateRecurringRequest;
import com.lamna.api.v1.dto.RecurringResponse;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.dto.CrearTransaccionProgramadaDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.service.TransaccionProgramadaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Movimientos recurrentes (v3, Bloque 4): suscripciones, alquiler, nómina…
 * El motor de ejecución programada ya existía; esto expone su API.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/recurring")
@RequiredArgsConstructor
public class RecurringApiController {

    private final CurrentUserResolver currentUserResolver;
    private final TransaccionProgramadaService programadaService;

    @GetMapping
    public ResponseEntity<List<RecurringResponse>> listRecurring(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        List<RecurringResponse> items = programadaService.listarPorUsuario(usuario.getId()).stream()
                .map(RecurringResponse::from)
                .toList();
        return ResponseEntity.ok(items);
    }

    @PostMapping
    public ResponseEntity<RecurringResponse> createRecurring(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateRecurringRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/recurring para {}: '{}'", usuario.getEmail(), request.concept());

        CrearTransaccionProgramadaDTO dto = CrearTransaccionProgramadaDTO.builder()
                .cuentaId(request.accountId())
                .concepto(request.concept())
                .importe(request.amount())
                .tipo(request.type())
                .categoria(request.category())
                .frecuencia(request.frequency())
                .diaEjecucion(request.dayOfExecution())
                .mesEjecucion(request.monthOfExecution())
                .build();

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(RecurringResponse.from(programadaService.crearProgramada(usuario.getId(), dto)));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<RecurringResponse> toggleRecurring(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        return ResponseEntity.ok(
                RecurringResponse.from(programadaService.alternarActiva(id, usuario.getId())));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRecurring(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        programadaService.eliminarProgramada(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }
}
