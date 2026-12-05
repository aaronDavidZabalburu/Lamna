package com.lamna.finance.controller;

import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.TransaccionService;
import com.lamna.shared.exception.LamnaException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Controller;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Endpoints POST heredados de formularios HTML.
 * Las vistas GET (/, /login, /dashboard) se sirven ahora desde {@link com.lamna.shared.SpaForwardController}.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class DashboardController {

    private static final String REDIRECT_DASHBOARD = "redirect:/dashboard";

    private final UsuarioRepository usuarioRepository;
    private final CuentaService cuentaService;
    private final TransaccionService transaccionService;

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
