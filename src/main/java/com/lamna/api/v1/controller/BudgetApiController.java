package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.BudgetResponse;
import com.lamna.api.v1.dto.UpsertBudgetRequest;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.entity.PresupuestoCategoria;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.repository.PresupuestoCategoriaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Presupuestos suaves por categoría (v3, Bloque 4): límite mensual
 * orientativo con el gasto real del mes en curso. No bloquea nada.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/budgets")
@RequiredArgsConstructor
public class BudgetApiController {

    private final CurrentUserResolver currentUserResolver;
    private final PresupuestoCategoriaRepository presupuestoRepository;
    private final TransaccionRepository transaccionRepository;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<BudgetResponse>> listBudgets(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        return ResponseEntity.ok(buildResponses(usuario));
    }

    @PutMapping
    @Transactional
    public ResponseEntity<List<BudgetResponse>> upsertBudget(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody UpsertBudgetRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("PUT /api/v1/budgets para {}: {} = {}", usuario.getEmail(),
                request.category(), request.monthlyLimit());

        PresupuestoCategoria presupuesto = presupuestoRepository
                .findByUsuarioIdAndCategoria(usuario.getId(), request.category())
                .orElseGet(() -> PresupuestoCategoria.builder()
                        .usuario(usuario)
                        .categoria(request.category())
                        .build());
        presupuesto.setLimiteMensual(request.monthlyLimit());
        presupuestoRepository.save(presupuesto);

        return ResponseEntity.ok(buildResponses(usuario));
    }

    @DeleteMapping("/{category}")
    @Transactional
    public ResponseEntity<List<BudgetResponse>> deleteBudget(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String category
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        presupuestoRepository.deleteByUsuarioIdAndCategoria(usuario.getId(), category);
        return ResponseEntity.ok(buildResponses(usuario));
    }

    private List<BudgetResponse> buildResponses(Usuario usuario) {
        LocalDate hoy = LocalDate.now();
        Map<String, BigDecimal> gastoMes = transaccionRepository
                .sumarGastosPorCategoria(
                        usuario.getId(),
                        hoy.withDayOfMonth(1).atStartOfDay(),
                        hoy.plusMonths(1).withDayOfMonth(1).atStartOfDay(),
                        null,
                        null)
                .stream()
                .collect(Collectors.toMap(
                        p -> p.getCategoria(),
                        p -> p.getTotal() == null ? BigDecimal.ZERO : p.getTotal(),
                        BigDecimal::add));

        return presupuestoRepository.findByUsuarioIdOrderByCategoriaAsc(usuario.getId()).stream()
                .map(p -> {
                    BigDecimal gastado = gastoMes.getOrDefault(p.getCategoria(), BigDecimal.ZERO);
                    double porcentaje = p.getLimiteMensual().signum() > 0
                            ? gastado.multiply(BigDecimal.valueOf(100))
                                    .divide(p.getLimiteMensual(), 1, RoundingMode.HALF_UP)
                                    .doubleValue()
                            : 0.0;
                    return new BudgetResponse(p.getCategoria(), p.getLimiteMensual(), gastado, porcentaje);
                })
                .toList();
    }
}
