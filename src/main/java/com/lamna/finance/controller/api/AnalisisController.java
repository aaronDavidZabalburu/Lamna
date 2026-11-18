package com.lamna.finance.controller.api;

import com.lamna.finance.ia.AnalisisTransaccionService;
import com.lamna.finance.ia.CategorizacionDTO;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/analisis")
@RequiredArgsConstructor
public class AnalisisController {

    private final AnalisisTransaccionService analisisTransaccionService;

    @GetMapping("/categorizar")
    public ResponseEntity<CategorizacionDTO> categorizar(@RequestParam @NotBlank String concepto) {
        log.debug("Petición REST recibida para categorizar concepto: '{}'", concepto);
        CategorizacionDTO respuesta = analisisTransaccionService.categorizar(concepto);
        return ResponseEntity.ok(respuesta);
    }
}
