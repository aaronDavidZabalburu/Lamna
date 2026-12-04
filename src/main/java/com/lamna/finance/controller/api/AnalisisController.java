package com.lamna.finance.controller.api;

import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.ia.AnalisisTransaccionService;
import com.lamna.finance.ia.CategorizacionDTO;
import com.lamna.finance.repository.UsuarioRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/analisis")
@RequiredArgsConstructor
public class AnalisisController {

    private final AnalisisTransaccionService analisisTransaccionService;
    private final UsuarioRepository usuarioRepository;

    @GetMapping("/categorizar")
    public ResponseEntity<CategorizacionDTO> categorizar(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam @NotBlank @Size(max = 255) String concepto,
            @RequestParam(required = false) TipoTransaccion tipo
    ) {
        UUID usuarioId = resolverUsuarioId(oauth2User);
        log.debug("Petición REST recibida para categorizar concepto: '{}' (tipo={}, usuarioId={})",
                concepto, tipo, usuarioId);
        CategorizacionDTO respuesta = analisisTransaccionService.categorizar(usuarioId, concepto, tipo);
        return ResponseEntity.ok(respuesta);
    }

    private UUID resolverUsuarioId(OAuth2User oauth2User) {
        if (oauth2User == null) {
            return null;
        }
        String email = oauth2User.getAttribute("email");
        if (email == null) {
            return null;
        }
        return usuarioRepository.findByEmail(email)
                .map(Usuario::getId)
                .orElse(null);
    }
}
