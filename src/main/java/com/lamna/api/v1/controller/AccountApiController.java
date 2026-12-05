package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.AccountResponse;
import com.lamna.api.v1.dto.CreateAccountRequest;
import com.lamna.api.v1.dto.JoinAccountRequest;
import com.lamna.api.v1.dto.UpdateAccountRequest;
import com.lamna.api.v1.service.ApiV1Mapper;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.service.CuentaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/accounts")
@RequiredArgsConstructor
public class AccountApiController {

    private final CurrentUserResolver currentUserResolver;
    private final CuentaService cuentaService;
    private final ApiV1Mapper mapper;

    @GetMapping
    public ResponseEntity<List<AccountResponse>> listAccounts(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/accounts para {}", usuario.getEmail());

        List<AccountResponse> accounts = cuentaService.listarCuentasPorUsuario(usuario.getId()).stream()
                .map(mapper::toAccountResponse)
                .toList();
        return ResponseEntity.ok(accounts);
    }

    @GetMapping("/{id}")
    public ResponseEntity<AccountResponse> getAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/accounts/{} para {}", id, usuario.getEmail());

        CuentaResponseDTO cuenta = cuentaService.obtenerCuentaDeUsuario(id, usuario.getId());
        return ResponseEntity.ok(mapper.toAccountResponse(cuenta));
    }

    @PostMapping
    public ResponseEntity<AccountResponse> createAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateAccountRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/accounts para {} (bankCode={})", usuario.getEmail(), request.bankCode());

        CrearCuentaDTO dto = CrearCuentaDTO.builder()
                .nombre(request.name().trim())
                .tipo(request.type())
                .saldo(request.balance())
                .bankCode(request.bankCode())
                .build();

        CuentaResponseDTO creada = cuentaService.crearCuenta(dto, usuario.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(mapper.toAccountResponse(creada));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AccountResponse> updateAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateAccountRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("PUT /api/v1/accounts/{} para {} (bankCode={})", id, usuario.getEmail(), request.bankCode());

        CuentaResponseDTO actualizada = cuentaService.actualizarCuentaDeUsuario(
                id,
                usuario.getId(),
                request.name(),
                request.type(),
                request.balance(),
                request.bankCode()
        );
        return ResponseEntity.ok(mapper.toAccountResponse(actualizada));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("DELETE /api/v1/accounts/{} para {}", id, usuario.getEmail());

        cuentaService.eliminarCuentaDeUsuario(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/join")
    public ResponseEntity<AccountResponse> joinSharedAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody JoinAccountRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/accounts/join para {}", usuario.getEmail());

        CuentaResponseDTO cuenta = cuentaService.unirseACuentaPorCodigo(request.invitationCode(), usuario.getId());
        return ResponseEntity.ok(mapper.toAccountResponse(cuenta));
    }

    @PostMapping("/{id}/leave")
    public ResponseEntity<Void> leaveSharedAccount(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/accounts/{}/leave para {}", id, usuario.getEmail());

        cuentaService.salirDeCuentaConjunta(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }
}
