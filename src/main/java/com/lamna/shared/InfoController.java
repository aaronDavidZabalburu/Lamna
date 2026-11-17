package com.lamna.shared;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/info")
@RequiredArgsConstructor
public class InfoController {

    private final LamnaProperties lamnaProperties;

    @GetMapping
    public ResponseEntity<LamnaProperties> obtenerInfo() {
        log.debug("Consultando propiedades de configuración de Lamna: {}", lamnaProperties.asesor().nombre());
        return ResponseEntity.ok(lamnaProperties);
    }
}
