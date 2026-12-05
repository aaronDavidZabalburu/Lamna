package com.lamna.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lamna.shared.exception.ErrorResponseDTO;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.function.Supplier;

@Slf4j
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final CustomOAuth2UserService customOAuth2UserService;
    private final ObjectMapper objectMapper;

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            ObjectProvider<CorsConfigurationSource> corsConfigurationSourceProvider
    ) throws Exception {
        log.debug("Configurando SecurityFilterChain para Lamna (Spring Security 6 + SPA BFF)");

        CorsConfigurationSource devCorsSource = corsConfigurationSourceProvider.getIfAvailable();
        if (devCorsSource != null) {
            log.info("Habilitando CORS de desarrollo (perfil 'dev') para http://localhost:5173");
            http.cors(cors -> cors.configurationSource(devCorsSource));
        }

        CookieCsrfTokenRepository csrfTokenRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfTokenRepository.setCookiePath("/");

        http
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()))
                .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR, DispatcherType.FORWARD)
                        .permitAll()
                        .requestMatchers(
                                "/",
                                "/index.html",
                                "/login",
                                "/privacidad",
                                "/css/**",
                                "/js/**",
                                "/api/info",
                                "/manifest.json",
                                "/sw.js",
                                "/icons/**",
                                "/banks/**",
                                "/favicon.svg",
                                "/assets/**"
                        )
                        .permitAll()
                        .anyRequest().authenticated())
                // Las rutas /api/** sin sesión o sin permisos responden 401/403 en JSON en vez de redirigir al login HTML
                .exceptionHandling(ex -> ex
                        .defaultAuthenticationEntryPointFor(apiAuthenticationEntryPoint(), this::esPeticionApi)
                        .defaultAccessDeniedHandlerFor(apiAccessDeniedHandler(), this::esPeticionApi))
                .oauth2Login(oauth2 -> oauth2
                        .loginPage("/login")
                        .userInfoEndpoint(userInfo -> userInfo
                                .userService(customOAuth2UserService))
                        .defaultSuccessUrl("/dashboard", true));

        return http.build();
    }

    @Bean
    @Profile("dev")
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5173"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("X-Conversation-Id"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private boolean esPeticionApi(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String apiPrefix = request.getContextPath() + "/api";
        return uri.equals(apiPrefix) || uri.startsWith(apiPrefix + "/");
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
                    .timestamp(Instant.now())
                    .status(status.value())
                    .error(status.getReasonPhrase())
                    .message("No hay una sesión válida. Inicia sesión en /login y usa el JSESSIONID actual.")
                    .path(request.getRequestURI())
                    .fieldErrors(Collections.emptyMap())
                    .build();

            writeJsonError(response, status, body);
        };
    }

    private AccessDeniedHandler apiAccessDeniedHandler() {
        return (request, response, accessDeniedException) -> {
            HttpStatus status = HttpStatus.FORBIDDEN;
            log.warn("403 en {} {}: {}",
                    request.getMethod(), request.getRequestURI(), accessDeniedException.getMessage());

            ErrorResponseDTO body = ErrorResponseDTO.builder()
                    .timestamp(Instant.now())
                    .status(status.value())
                    .error(status.getReasonPhrase())
                    .message("Acceso denegado o token CSRF no válido.")
                    .path(request.getRequestURI())
                    .fieldErrors(Collections.emptyMap())
                    .build();

            writeJsonError(response, status, body);
        };
    }

    private void writeJsonError(HttpServletResponse response, HttpStatus status, ErrorResponseDTO body)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getWriter(), body);
    }

    /**
     * Handler CSRF oficial de Spring Security 6 para SPAs, compatible además con las
     * vistas Thymeleaf existentes que envían el token enmascarado vía formulario o meta tag.
     */
    static final class SpaCsrfTokenRequestHandler implements CsrfTokenRequestHandler {

        private final CsrfTokenRequestHandler plain = new CsrfTokenRequestAttributeHandler();
        private final CsrfTokenRequestHandler xor = new XorCsrfTokenRequestAttributeHandler();

        @Override
        public void handle(HttpServletRequest request, HttpServletResponse response, Supplier<CsrfToken> csrfToken) {
            this.xor.handle(request, response, csrfToken);
            // Fuerza la resolución del token diferido para que CookieCsrfTokenRepository emita la cookie XSRF-TOKEN
            csrfToken.get();
        }

        @Override
        public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken csrfToken) {
            String headerValue = request.getHeader(csrfToken.getHeaderName());
            if (StringUtils.hasText(headerValue)) {
                // Si la cabecera contiene un token XOR-enmascarado (legacy Thymeleaf dashboard.js), se desenmascara;
                // si es el token plano leído desde la cookie XSRF-TOKEN (SPA), se resuelve con plain.
                String unmasked = this.xor.resolveCsrfTokenValue(request, csrfToken);
                return (unmasked != null) ? unmasked : this.plain.resolveCsrfTokenValue(request, csrfToken);
            }
            return this.xor.resolveCsrfTokenValue(request, csrfToken);
        }
    }

    /**
     * Filtro ligero que garantiza que el token CSRF diferido se cargue en cada petición
     * para emitir la cookie XSRF-TOKEN antes de confirmar la respuesta.
     */
    static final class CsrfCookieFilter extends OncePerRequestFilter {

        @Override
        protected void doFilterInternal(
                HttpServletRequest request,
                HttpServletResponse response,
                FilterChain filterChain
        ) throws ServletException, IOException {
            CsrfToken csrfToken = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
            if (csrfToken != null) {
                csrfToken.getToken();
            }
            filterChain.doFilter(request, response);
        }
    }
}
