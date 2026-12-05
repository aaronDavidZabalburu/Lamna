package com.lamna.api.v1.service;

import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CurrentUserResolver {

    private final UsuarioRepository usuarioRepository;

    public Usuario requireUser(OAuth2User oauth2User) {
        if (oauth2User == null) {
            throw new InsufficientAuthenticationException("No hay una sesión autenticada activa");
        }
        String email = oauth2User.getAttribute("email");
        if (email == null || email.isBlank()) {
            throw new InsufficientAuthenticationException("La sesión OAuth2 no contiene un email válido");
        }
        return usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + email));
    }
}
