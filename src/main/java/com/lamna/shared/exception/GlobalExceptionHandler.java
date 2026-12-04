package com.lamna.shared.exception;

import com.lamna.chat.exception.ConversacionNoEncontradaException;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.finance.exception.CategoriaInvalidaException;
import com.lamna.finance.exception.CategoriaNoEncontradaException;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.DocumentoInvalidoException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.UUID;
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
            case FechaTransaccionInvalidaException ignored -> HttpStatus.BAD_REQUEST;
            case ConversacionNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case CategoriaNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case CategoriaInvalidaException ignored -> HttpStatus.BAD_REQUEST;
            case CuentaCompartidaException ignored -> HttpStatus.BAD_REQUEST;
            case DocumentoInvalidoException ignored -> HttpStatus.BAD_REQUEST;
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

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponseDTO> handleMaxUploadSize(
            MaxUploadSizeExceededException ex,
            HttpServletRequest request
    ) {
        HttpStatus status = HttpStatus.BAD_REQUEST;
        log.warn("Archivo demasiado grande en {}: {}", request.getRequestURI(), ex.getMessage());

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(status.value())
                .error(status.getReasonPhrase())
                .message("El archivo supera el tamaño máximo permitido de 10 MB")
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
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

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponseDTO> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        String mensajeValidacion = ex.getConstraintViolations().stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .collect(Collectors.joining("; "));

        if (mensajeValidacion.isBlank()) {
            mensajeValidacion = "Parámetros de entrada no válidos";
        }

        log.warn("Error de validación de restricciones en {}: {}", request.getRequestURI(), mensajeValidacion);

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(HttpStatus.BAD_REQUEST.value())
                .error(HttpStatus.BAD_REQUEST.getReasonPhrase())
                .message(mensajeValidacion)
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ErrorResponseDTO> handleHandlerMethodValidation(
            HandlerMethodValidationException ex,
            HttpServletRequest request
    ) {
        String mensajeValidacion = ex.getParameterValidationResults().stream()
                .flatMap(result -> {
                    String param = result.getMethodParameter().getParameterName();
                    return result.getResolvableErrors().stream()
                            .map(err -> (param != null ? param + ": " : "") + err.getDefaultMessage());
                })
                .collect(Collectors.joining("; "));

        if (mensajeValidacion.isBlank()) {
            mensajeValidacion = "Parámetros de entrada no válidos";
        }

        log.warn("Error de validación de parámetros en {}: {}", request.getRequestURI(), mensajeValidacion);

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(HttpStatus.BAD_REQUEST.value())
                .error(HttpStatus.BAD_REQUEST.getReasonPhrase())
                .message(mensajeValidacion)
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponseDTO> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        String parametro = ex.getName();
        Class<?> tipoEsperado = ex.getRequiredType();

        String mensaje;
        if (tipoEsperado != null && tipoEsperado.isEnum()) {
            String valoresPermitidos = Arrays.stream(tipoEsperado.getEnumConstants())
                    .map(Object::toString)
                    .collect(Collectors.joining(", "));
            mensaje = "Valor no válido para el parámetro '" + parametro + "'. Valores permitidos: " + valoresPermitidos;
        } else if (tipoEsperado == LocalDate.class) {
            mensaje = "Formato de fecha no válido para el parámetro '" + parametro + "'. Usa el formato ISO yyyy-MM-dd";
        } else if (tipoEsperado == UUID.class) {
            mensaje = "Formato de identificador UUID no válido para el parámetro '" + parametro + "'";
        } else {
            mensaje = "Valor no válido para el parámetro '" + parametro + "'";
        }

        log.warn("Error de tipo en el parámetro '{}' en {}: {}", parametro, request.getRequestURI(), ex.getMessage());

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(HttpStatus.BAD_REQUEST.value())
                .error(HttpStatus.BAD_REQUEST.getReasonPhrase())
                .message(mensaje)
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }

    @ExceptionHandler({ResourceAccessException.class, RestClientException.class})
    public ResponseEntity<ErrorResponseDTO> handleRestClientException(
            RestClientException ex,
            HttpServletRequest request
    ) {
        HttpStatus status = HttpStatus.SERVICE_UNAVAILABLE;

        log.warn("Error de comunicación con proveedor externo en {}: {}", request.getRequestURI(), ex.getMessage());

        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .status(status.value())
                .error(status.getReasonPhrase())
                .message("El servicio de inteligencia artificial no está disponible temporalmente. Inténtalo de nuevo más tarde.")
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }
}
