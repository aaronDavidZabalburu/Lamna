package com.lamna.security;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.DefaultCsrfToken;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityConfigCsrfTest {

    @Test
    void spaCsrfHandlerDebeSoportarHeaderPlanoSpaHeaderEnmascaradoLegacyYFormulario() {
        String rawToken = UUID.randomUUID().toString();
        CsrfToken expected = new DefaultCsrfToken("X-XSRF-TOKEN", "_csrf", rawToken);
        SecurityConfig.SpaCsrfTokenRequestHandler handler = new SecurityConfig.SpaCsrfTokenRequestHandler();

        // 1. Generar token XOR-enmascarado tal como lo renderiza Thymeleaf en _csrf
        MockHttpServletRequest renderReq = new MockHttpServletRequest("GET", "/dashboard");
        MockHttpServletResponse renderRes = new MockHttpServletResponse();
        handler.handle(renderReq, renderRes, () -> expected);
        CsrfToken maskedToken = (CsrfToken) renderReq.getAttribute(CsrfToken.class.getName());
        assertThat(maskedToken).isNotNull();
        String xorMaskedValue = maskedToken.getToken();
        assertThat(xorMaskedValue).isNotEqualTo(rawToken);

        // 2. Caso SPA: cabecera X-XSRF-TOKEN contiene el token crudo de la cookie XSRF-TOKEN
        MockHttpServletRequest spaReq = new MockHttpServletRequest("POST", "/api/v1/accounts");
        spaReq.addHeader("X-XSRF-TOKEN", rawToken);
        assertThat(handler.resolveCsrfTokenValue(spaReq, expected)).isEqualTo(rawToken);

        // 3. Caso Thymeleaf dashboard.js: cabecera X-XSRF-TOKEN contiene el token XOR-enmascarado del <meta>
        MockHttpServletRequest legacyAjaxReq = new MockHttpServletRequest("POST", "/api/finanzas/transacciones");
        legacyAjaxReq.addHeader("X-XSRF-TOKEN", xorMaskedValue);
        assertThat(handler.resolveCsrfTokenValue(legacyAjaxReq, expected)).isEqualTo(rawToken);

        // 4. Caso Thymeleaf <form>: parámetro _csrf contiene el token XOR-enmascarado
        MockHttpServletRequest formReq = new MockHttpServletRequest("POST", "/cuentas");
        formReq.setParameter("_csrf", xorMaskedValue);
        assertThat(handler.resolveCsrfTokenValue(formReq, expected)).isEqualTo(rawToken);

        // 5. Token inválido en cabecera no coincide con el esperado
        MockHttpServletRequest badReq = new MockHttpServletRequest("POST", "/api/v1/accounts");
        badReq.addHeader("X-XSRF-TOKEN", "token-falso");
        assertThat(handler.resolveCsrfTokenValue(badReq, expected)).isNotEqualTo(rawToken);
    }

    @Test
    void csrfCookieFilterDebeCargarTokenDiferidoYContinuarCadena() throws Exception {
        SecurityConfig.CsrfCookieFilter filter = new SecurityConfig.CsrfCookieFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/auth/me");
        MockHttpServletResponse response = new MockHttpServletResponse();

        AtomicBoolean tokenLoaded = new AtomicBoolean(false);
        CsrfToken deferred = new CsrfToken() {
            @Override
            public String getHeaderName() {
                return "X-XSRF-TOKEN";
            }

            @Override
            public String getParameterName() {
                return "_csrf";
            }

            @Override
            public String getToken() {
                tokenLoaded.set(true);
                return "raw-token";
            }
        };
        request.setAttribute(CsrfToken.class.getName(), deferred);

        AtomicBoolean chainCalled = new AtomicBoolean(false);
        FilterChain chain = (req, res) -> chainCalled.set(true);

        filter.doFilter(request, response, chain);

        assertThat(tokenLoaded).isTrue();
        assertThat(chainCalled).isTrue();
    }
}
