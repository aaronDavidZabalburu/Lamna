package com.lamna.shared;

import com.lamna.chat.config.AsesorInfoDTO;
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
    public ResponseEntity<AsesorInfoDTO> obtenerInfo() {
        log.debug("Consultando información pública del asesor Lamna: {}", lamnaProperties.asesor().nombre());
        return ResponseEntity.ok(AsesorInfoDTO.from(lamnaProperties.asesor()));
    }
}
