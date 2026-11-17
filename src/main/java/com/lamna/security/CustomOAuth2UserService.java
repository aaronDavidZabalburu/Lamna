package com.lamna.security;

import com.lamna.finance.entity.Usuario;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UsuarioRepository usuarioRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth2User = super.loadUser(userRequest);

        String email = oauth2User.getAttribute("email");
        if (email == null || email.isBlank()) {
            log.error("El proveedor OAuth2 no ha devuelto un email para el usuario autenticado");
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("email_no_disponible"),
                    "El proveedor de identidad no ha facilitado un email"
            );
        }

        String nombre = oauth2User.getAttribute("name");
        String fotoUrl = oauth2User.getAttribute("picture");
        String proveedor = userRequest.getClientRegistration().getRegistrationId();

        usuarioRepository.findByEmail(email).ifPresentOrElse(
                existente -> {
                    log.debug("Actualizando datos del usuario existente: {}", email);
                    existente.setNombre(nombre != null ? nombre : existente.getNombre());
                    existente.setFotoUrl(fotoUrl);
                    existente.setProveedorOauth(proveedor);
                    usuarioRepository.save(existente);
                },
                () -> {
                    log.info("Registrando nuevo usuario desde {}: {}", proveedor, email);
                    Usuario nuevo = Usuario.builder()
                            .email(email)
                            .nombre(nombre != null ? nombre : email)
                            .fotoUrl(fotoUrl)
                            .proveedorOauth(proveedor)
                            .build();
                    usuarioRepository.save(nuevo);
                }
        );

        return oauth2User;
    }
}
