package com.lamna.finance.controller.api;

import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CategoriasCatalogoResponseDTO;
import com.lamna.finance.dto.CrearCategoriaDTO;
import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CrearTransaccionProgramadaDTO;
import com.lamna.finance.dto.CrearTransferenciaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.dto.PeriodoFiltro;
import com.lamna.finance.dto.ResumenFinancieroDTO;
import com.lamna.finance.dto.TransaccionProgramadaResponseDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.dto.UnirseCuentaDTO;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CategoriaService;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.ResumenFinancieroService;
import com.lamna.finance.service.TransaccionProgramadaService;
import com.lamna.finance.service.TransaccionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/finanzas")
@RequiredArgsConstructor
public class FinanzasApiController {

    private final ResumenFinancieroService resumenFinancieroService;
    private final CuentaService cuentaService;
    private final TransaccionService transaccionService;
    private final TransaccionProgramadaService transaccionProgramadaService;
    private final CategoriaService categoriaService;
    private final UsuarioRepository usuarioRepository;

    @GetMapping("/resumen")
    public ResponseEntity<ResumenFinancieroDTO> obtenerResumen(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam(defaultValue = "MES") PeriodoFiltro periodo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam(required = false) UUID cuentaId,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) TipoTransaccion tipo
    ) {
        String email = oauth2User.getAttribute("email");
        log.debug("Petición REST GET /api/finanzas/resumen para {} (periodo={}, fecha={}, cuentaId={}, categoria={}, tipo={})",
                email, periodo, fecha, cuentaId, categoria, tipo);

        ResumenFinancieroDTO resumen = resumenFinancieroService.obtenerResumen(
                email, periodo, fecha, cuentaId, categoria, tipo);
        return ResponseEntity.ok(resumen);
    }

    @GetMapping("/cuentas")
    public ResponseEntity<List<CuentaResponseDTO>> listarCuentas(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST GET /api/finanzas/cuentas para {}", usuario.getEmail());
        return ResponseEntity.ok(cuentaService.listarCuentasPorUsuario(usuario.getId()));
    }

    @PostMapping("/cuentas/unirse")
    public ResponseEntity<CuentaResponseDTO> unirseACuenta(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody UnirseCuentaDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.info("Petición REST POST /api/finanzas/cuentas/unirse para {}", usuario.getEmail());
        return ResponseEntity.ok(cuentaService.unirseACuentaPorCodigo(dto.codigo(), usuario.getId()));
    }

    @PostMapping("/cuentas/{id}/salir")
    public ResponseEntity<Void> salirDeCuenta(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.info("Petición REST POST /api/finanzas/cuentas/{}/salir para {}", id, usuario.getEmail());
        cuentaService.salirDeCuentaConjunta(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/transacciones")
    public ResponseEntity<TransaccionResponseDTO> crearTransaccion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CrearTransaccionDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        if (!cuentaService.usuarioTieneAcceso(dto.cuentaId(), usuario.getId())) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó crear una transacción en la cuenta ajena {}",
                    usuario.getEmail(), dto.cuentaId());
            throw new CuentaNoEncontradaException(dto.cuentaId());
        }

        log.debug("Petición REST POST /api/finanzas/transacciones para {} en cuenta {}",
                usuario.getEmail(), dto.cuentaId());
        TransaccionResponseDTO creada = transaccionService.crearTransaccion(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @PostMapping("/transferencias")
    public ResponseEntity<List<TransaccionResponseDTO>> crearTransferencia(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CrearTransferenciaDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.info("Petición REST POST /api/finanzas/transferencias para {} ({} -> {})",
                usuario.getEmail(), dto.cuentaOrigenId(), dto.cuentaDestinoId());
        List<TransaccionResponseDTO> creadas = transaccionService.crearTransferencia(usuario.getId(), dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(creadas);
    }

    @PutMapping("/transacciones/{id}")
    public ResponseEntity<TransaccionResponseDTO> actualizarTransaccion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id,
            @Valid @RequestBody CrearTransaccionDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST PUT /api/finanzas/transacciones/{} para {}", id, usuario.getEmail());
        TransaccionResponseDTO actualizada = transaccionService.actualizarTransaccionDeUsuario(
                id, usuario.getId(), dto);
        return ResponseEntity.ok(actualizada);
    }

    @DeleteMapping("/transacciones/{id}")
    public ResponseEntity<Void> eliminarTransaccion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST DELETE /api/finanzas/transacciones/{} para {}", id, usuario.getEmail());
        transaccionService.eliminarTransaccionDeUsuario(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/categorias")
    public ResponseEntity<CategoriasCatalogoResponseDTO> listarCategorias(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST GET /api/finanzas/categorias para {}", usuario.getEmail());
        CategoriasCatalogoResponseDTO respuesta = CategoriasCatalogoResponseDTO.builder()
                .categorias(categoriaService.listarCategorias(usuario.getId()))
                .iconosDisponibles(categoriaService.listarIconosDisponibles())
                .build();
        return ResponseEntity.ok(respuesta);
    }

    @PostMapping("/categorias")
    public ResponseEntity<CategoriaResponseDTO> crearCategoria(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CrearCategoriaDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.info("Petición REST POST /api/finanzas/categorias para {}: '{}'", usuario.getEmail(), dto.nombre());
        CategoriaResponseDTO creada = categoriaService.crearCategoria(usuario.getId(), dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @DeleteMapping("/categorias/{id}")
    public ResponseEntity<Void> eliminarCategoria(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.info("Petición REST DELETE /api/finanzas/categorias/{} para {}", id, usuario.getEmail());
        categoriaService.eliminarCategoria(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/programadas")
    public ResponseEntity<List<TransaccionProgramadaResponseDTO>> listarProgramadas(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST GET /api/finanzas/programadas para {}", usuario.getEmail());
        return ResponseEntity.ok(transaccionProgramadaService.listarPorUsuario(usuario.getId()));
    }

    @PostMapping("/programadas")
    public ResponseEntity<TransaccionProgramadaResponseDTO> crearProgramada(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CrearTransaccionProgramadaDTO dto
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST POST /api/finanzas/programadas para {} en cuenta {}",
                usuario.getEmail(), dto.cuentaId());
        TransaccionProgramadaResponseDTO creada = transaccionProgramadaService.crearProgramada(usuario.getId(), dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @PatchMapping("/programadas/{id}/toggle")
    public ResponseEntity<TransaccionProgramadaResponseDTO> alternarProgramada(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST PATCH /api/finanzas/programadas/{}/toggle para {}", id, usuario.getEmail());
        return ResponseEntity.ok(transaccionProgramadaService.alternarActiva(id, usuario.getId()));
    }

    @DeleteMapping("/programadas/{id}")
    public ResponseEntity<Void> eliminarProgramada(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Petición REST DELETE /api/finanzas/programadas/{} para {}", id, usuario.getEmail());
        transaccionProgramadaService.eliminarProgramada(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    private Usuario obtenerUsuario(OAuth2User oauth2User) {
        String email = oauth2User.getAttribute("email");
        return usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + email));
    }
}
