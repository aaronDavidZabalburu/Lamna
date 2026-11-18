package com.lamna.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lamna.shared.exception.ErrorResponseDTO;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

import java.nio.charset.StandardCharsets;

@Slf4j
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

        private final CustomOAuth2UserService customOAuth2UserService;
        private final ObjectMapper objectMapper;

        @Bean
        public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
                log.debug("Configurando SecurityFilterChain para Lamna");

                http
                                // TODO: reactivar CSRF cuando los formularios estén estabilizados
                                .csrf(AbstractHttpConfigurer::disable)
                                .authorizeHttpRequests(auth -> auth
                                                .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR)
                                                .permitAll()
                                                .requestMatchers("/login", "/css/**", "/js/**", "/api/info")
                                                .permitAll()
                                                .anyRequest().authenticated())
                                // Las rutas /api/** sin sesión responden 401 en JSON en vez de redirigir al login HTML
                                .exceptionHandling(ex -> ex
                                                .defaultAuthenticationEntryPointFor(
                                                                apiAuthenticationEntryPoint(), this::esPeticionApi))
                                .oauth2Login(oauth2 -> oauth2
                                                .loginPage("/login")
                                                .userInfoEndpoint(userInfo -> userInfo
                                                                .userService(customOAuth2UserService))
                                                .defaultSuccessUrl("/dashboard", true));

                return http.build();
        }

        private boolean esPeticionApi(HttpServletRequest request) {
                return request.getRequestURI().startsWith(request.getContextPath() + "/api/");
        }

        private boolean tieneContextoDeSeguridad(HttpServletRequest request) {
                HttpSession session = request.getSession(false);
                return session != null
                                && session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY) != null;
        }

        /** Solo los primeros caracteres: suficiente para comparar con la cookie sin volcar el ID completo al log. */
        private String abreviar(String sessionId) {
                if (sessionId == null) {
                        return "ninguna";
                }
                return sessionId.substring(0, Math.min(6, sessionId.length())) + "…";
        }

        private AuthenticationEntryPoint apiAuthenticationEntryPoint() {
                return (request, response, authException) -> {
                        HttpStatus status = HttpStatus.UNAUTHORIZED;
                        log.warn("401 en {} {} | cookie recibida: {} | sesión solicitada: {} | el servidor la conoce: {} | sesión autenticada: {}",
                                        request.getMethod(), request.getRequestURI(),
                                        request.getHeader("Cookie") != null,
                                        abreviar(request.getRequestedSessionId()),
                                        request.isRequestedSessionIdValid(),
                                        tieneContextoDeSeguridad(request));

                        ErrorResponseDTO body = ErrorResponseDTO.builder()
                                        .status(status.value())
                                        .error(status.getReasonPhrase())
                                        .message("No hay una sesión válida. Inicia sesión en /login y usa el JSESSIONID actual.")
                                        .path(request.getRequestURI())
                                        .build();

                        response.setStatus(status.value());
                        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                        objectMapper.writeValue(response.getWriter(), body);
                };
        }
}
