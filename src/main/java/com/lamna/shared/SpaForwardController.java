package com.lamna.shared;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Redirige internamente (forward) las rutas de la SPA React hacia /index.html.
 * No intercepta /api/**, /oauth2/**, /login/oauth2/**, /logout, /privacidad ni assets estáticos.
 * Mantiene /login respondiendo HTTP 200 para conservar el HEALTHCHECK del Dockerfile.
 */
@Slf4j
@Controller
public class SpaForwardController {

    @GetMapping({
            "/",
            "/login",
            "/dashboard",
            "/transactions",
            "/analytics",
            "/ai",
            "/accounts",
            "/profile"
    })
    public String forwardToSpa() {
        log.trace("Reenviando ruta SPA hacia /index.html");
        return "forward:/index.html";
    }
}
