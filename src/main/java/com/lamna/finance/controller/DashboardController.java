package com.lamna.finance.controller;

import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.dto.TransaccionProgramadaResponseDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CategoriaService;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.TransaccionProgramadaService;
import com.lamna.finance.service.TransaccionService;
import com.lamna.shared.exception.LamnaException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Controller
@RequiredArgsConstructor
public class DashboardController {

    private static final int MAX_TRANSACCIONES_RECIENTES = 10;
    private static final String REDIRECT_DASHBOARD = "redirect:/dashboard";

    private final UsuarioRepository usuarioRepository;
    private final CuentaService cuentaService;
    private final TransaccionService transaccionService;
    private final TransaccionProgramadaService transaccionProgramadaService;
    private final CategoriaService categoriaService;

    @GetMapping("/login")
    public String login() {
        return "login";
    }

    @GetMapping({"/", "/dashboard"})
    public String dashboard(@AuthenticationPrincipal OAuth2User oauth2User, Model model) {
        Usuario usuario = obtenerUsuario(oauth2User);
        log.debug("Cargando dashboard del usuario {}", usuario.getEmail());

        transaccionProgramadaService.procesarPendientesDeUsuario(usuario.getId());

        List<CuentaResponseDTO> cuentas = cuentaService.listarCuentasPorUsuario(usuario.getId());

        List<TransaccionResponseDTO> transacciones = transaccionService.listarRecientesPorUsuario(
                usuario.getId(),
                PageRequest.of(0, MAX_TRANSACCIONES_RECIENTES)
        );

        long programadasActivasCount = transaccionProgramadaService.listarPorUsuario(usuario.getId()).stream()
                .filter(TransaccionProgramadaResponseDTO::activa)
                .count();

        BigDecimal saldoTotal = cuentas.stream()
                .map(CuentaResponseDTO::saldo)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<CategoriaResponseDTO> categoriasUsuario = categoriaService.listarCategorias(usuario.getId());

        model.addAttribute("usuarioNombre", usuario.getNombre());
        model.addAttribute("usuarioEmail", usuario.getEmail());
        model.addAttribute("usuarioFoto", usuario.getFotoUrl());
        model.addAttribute("cuentas", cuentas);
        model.addAttribute("transacciones", transacciones);
        model.addAttribute("saldoTotal", saldoTotal);
        model.addAttribute("programadasActivasCount", programadasActivasCount);
        model.addAttribute("tiposCuenta", TipoCuenta.values());
        model.addAttribute("tiposTransaccion", TipoTransaccion.values());
        model.addAttribute("categorias", CategoriaTransaccion.values());
        model.addAttribute("categoriasUsuario", categoriasUsuario);
        model.addAttribute("iconosDisponibles", categoriaService.listarIconosDisponibles());

        return "dashboard";
    }

    @PostMapping("/cuentas")
    public String crearCuenta(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @ModelAttribute CrearCuentaDTO dto,
            BindingResult bindingResult,
            RedirectAttributes redirectAttributes
    ) {
        if (bindingResult.hasErrors()) {
            redirectAttributes.addFlashAttribute("error", resumirErrores(bindingResult));
            return REDIRECT_DASHBOARD;
        }

        Usuario usuario = obtenerUsuario(oauth2User);
        try {
            // El propietario siempre es el usuario autenticado, nunca el valor recibido en el formulario
            cuentaService.crearCuenta(dto, usuario.getId());
            redirectAttributes.addFlashAttribute("mensaje", "Cuenta \"" + dto.nombre() + "\" creada correctamente");
        } catch (LamnaException ex) {
            log.warn("No se pudo crear la cuenta: {}", ex.getMessage());
            redirectAttributes.addFlashAttribute("error", ex.getMessage());
        }
        return REDIRECT_DASHBOARD;
    }

    @PostMapping("/cuentas/{id}/eliminar")
    public String eliminarCuenta(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id,
            RedirectAttributes redirectAttributes
    ) {
        Usuario usuario = obtenerUsuario(oauth2User);
        try {
            cuentaService.eliminarCuentaDeUsuario(id, usuario.getId());
            redirectAttributes.addFlashAttribute("mensaje", "Cuenta eliminada correctamente");
        } catch (LamnaException ex) {
            log.warn("No se pudo eliminar la cuenta {}: {}", id, ex.getMessage());
            redirectAttributes.addFlashAttribute("error", ex.getMessage());
        }
        return REDIRECT_DASHBOARD;
    }

    @PostMapping("/transacciones")
    public String crearTransaccion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @ModelAttribute CrearTransaccionDTO dto,
            BindingResult bindingResult,
            RedirectAttributes redirectAttributes
    ) {
        if (bindingResult.hasErrors()) {
            redirectAttributes.addFlashAttribute("error", resumirErrores(bindingResult));
            return REDIRECT_DASHBOARD;
        }

        Usuario usuario = obtenerUsuario(oauth2User);

        boolean cuentaPropia = cuentaService.usuarioTieneAcceso(dto.cuentaId(), usuario.getId());
        if (!cuentaPropia) {
            log.warn("El usuario {} intentó operar sobre una cuenta ajena: {}", usuario.getEmail(), dto.cuentaId());
            redirectAttributes.addFlashAttribute("error", "La cuenta seleccionada no es válida");
            return REDIRECT_DASHBOARD;
        }

        try {
            transaccionService.crearTransaccion(dto);
            redirectAttributes.addFlashAttribute("mensaje", "Transacción registrada correctamente");
        } catch (LamnaException ex) {
            log.warn("No se pudo registrar la transacción: {}", ex.getMessage());
            redirectAttributes.addFlashAttribute("error", ex.getMessage());
        }
        return REDIRECT_DASHBOARD;
    }

    private Usuario obtenerUsuario(OAuth2User oauth2User) {
        String email = oauth2User.getAttribute("email");
        return usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + email));
    }

    private String resumirErrores(BindingResult bindingResult) {
        return bindingResult.getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .collect(Collectors.joining("; "));
    }
}
