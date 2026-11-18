package com.lamna.shared.exception;

import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    @ExceptionHandler(ProveedorNoDisponibleException.class)
    public ResponseEntity<ErrorResponseDTO> handleProveedorNoDisponible(
            ProveedorNoDisponibleException ex,
            HttpServletRequest request
    ) {
        HttpStatus status = HttpStatus.SERVICE_UNAVAILABLE;

        log.warn("Proveedor de IA no disponible para la tarea {} en {}", ex.getTarea(), request.getRequestURI());

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(ex.getMessage())
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }

    @ExceptionHandler(LamnaException.class)
    public ResponseEntity<ErrorResponseDTO> handleLamnaException(
            LamnaException ex,
            HttpServletRequest request
    ) {
        HttpStatus status = switch (ex) {
            case CuentaNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case TransaccionNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case UsuarioNoEncontradoException ignored -> HttpStatus.NOT_FOUND;
            case SaldoInsuficienteException ignored -> HttpStatus.BAD_REQUEST;
            default -> HttpStatus.BAD_REQUEST;
        };

        log.warn("Excepción de dominio [{} - {}] en {}: {}",
                status.value(), ex.getClass().getSimpleName(), request.getRequestURI(), ex.getMessage());

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(ex.getMessage())
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(status).body(body);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponseDTO> handleValidationException(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        String mensajeValidacion = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .collect(Collectors.joining("; "));

        log.warn("Error de validación en {}: {}", request.getRequestURI(), mensajeValidacion);

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(HttpStatus.BAD_REQUEST.value())
                .error(HttpStatus.BAD_REQUEST.getReasonPhrase())
                .message(mensajeValidacion)
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }
}
