package com.lamna.shared;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Slf4j
@Controller
@RequiredArgsConstructor
public class PrivacidadController {

    @GetMapping("/privacidad")
    public String privacidad() {
        log.debug("Sirviendo página pública de política de privacidad (/privacidad)");
        return "privacidad";
    }
}
