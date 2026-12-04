package com.lamna.finance.controller.api;

import com.lamna.finance.dto.PeriodoFiltro;
import com.lamna.finance.dto.ResumenFinancieroDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.service.ResumenFinancieroService;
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
@RequestMapping("/api/finanzas")
@RequiredArgsConstructor
public class FinanzasApiController {

    private final ResumenFinancieroService resumenFinancieroService;

    @GetMapping("/resumen")
    public ResponseEntity<ResumenFinancieroDTO> obtenerResumen(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam(defaultValue = "MES") PeriodoFiltro periodo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam(required = false) UUID cuentaId,
            @RequestParam(required = false) CategoriaTransaccion categoria,
            @RequestParam(required = false) TipoTransaccion tipo
    ) {
        String email = oauth2User.getAttribute("email");
        log.debug("Petición REST GET /api/finanzas/resumen para {} (periodo={}, fecha={}, cuentaId={}, categoria={}, tipo={})",
                email, periodo, fecha, cuentaId, categoria, tipo);

        ResumenFinancieroDTO resumen = resumenFinancieroService.obtenerResumen(
                email, periodo, fecha, cuentaId, categoria, tipo);
        return ResponseEntity.ok(resumen);
    }
}
