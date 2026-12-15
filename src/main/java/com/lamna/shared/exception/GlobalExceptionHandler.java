package com.lamna.shared.exception;

import com.lamna.chat.exception.ConversacionNoEncontradaException;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.finance.exception.BancoInvalidoException;
import com.lamna.finance.exception.CategoriaInvalidaException;
import com.lamna.finance.exception.CategoriaNoEncontradaException;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.DocumentoInvalidoException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.MetaNoEncontradaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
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
        log.warn("Proveedor de IA no disponible para la tarea {} en {}", ex.getTarea(), request.getRequestURI());
        return buildResponse(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), request, Collections.emptyMap());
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
            case ConversacionNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case CategoriaNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case MetaNoEncontradaException ignored -> HttpStatus.NOT_FOUND;
            case SaldoInsuficienteException ignored -> HttpStatus.BAD_REQUEST;
            case FechaTransaccionInvalidaException ignored -> HttpStatus.BAD_REQUEST;
            case CategoriaInvalidaException ignored -> HttpStatus.BAD_REQUEST;
            case CuentaCompartidaException ignored -> HttpStatus.BAD_REQUEST;
            case DocumentoInvalidoException ignored -> HttpStatus.BAD_REQUEST;
            case BancoInvalidoException ignored -> HttpStatus.BAD_REQUEST;
            default -> HttpStatus.BAD_REQUEST;
        };

        log.warn("Excepción de dominio [{} - {}] en {}: {}",
                status.value(), ex.getClass().getSimpleName(), request.getRequestURI(), ex.getMessage());

        Map<String, String> fieldErrors = ex instanceof BancoInvalidoException
                ? Map.of("bankCode", ex.getMessage())
                : Collections.emptyMap();

        return buildResponse(status, ex.getMessage(), request, fieldErrors);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponseDTO> handleMaxUploadSize(
            MaxUploadSizeExceededException ex,
            HttpServletRequest request
    ) {
        log.warn("Archivo demasiado grande en {}: {}", request.getRequestURI(), ex.getMessage());
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "El archivo supera el tamaño máximo permitido de 10 MB",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponseDTO> handleValidationException(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            String msg = err.getDefaultMessage() != null ? err.getDefaultMessage() : "Valor no válido";
            fieldErrors.merge(err.getField(), msg, (a, b) -> a + "; " + b);
        }

        String mensajeValidacion = fieldErrors.entrySet().stream()
                .map(entry -> entry.getKey() + ": " + entry.getValue())
                .collect(Collectors.joining("; "));

        if (mensajeValidacion.isBlank()) {
            mensajeValidacion = "Error de validación en los datos enviados";
        }

        log.warn("Error de validación en {}: {}", request.getRequestURI(), mensajeValidacion);
        return buildResponse(HttpStatus.BAD_REQUEST, mensajeValidacion, request, fieldErrors);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponseDTO> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (ConstraintViolation<?> v : ex.getConstraintViolations()) {
            String path = v.getPropertyPath() != null ? v.getPropertyPath().toString() : "param";
            int lastDot = path.lastIndexOf('.');
            String field = lastDot >= 0 ? path.substring(lastDot + 1) : path;
            String msg = v.getMessage() != null ? v.getMessage() : "Valor no válido";
            fieldErrors.merge(field, msg, (a, b) -> a + "; " + b);
        }

        String mensajeValidacion = ex.getConstraintViolations().stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .collect(Collectors.joining("; "));

        if (mensajeValidacion.isBlank()) {
            mensajeValidacion = "Parámetros de entrada no válidos";
        }

        log.warn("Error de validación de restricciones en {}: {}", request.getRequestURI(), mensajeValidacion);
        return buildResponse(HttpStatus.BAD_REQUEST, mensajeValidacion, request, fieldErrors);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ErrorResponseDTO> handleHandlerMethodValidation(
            HandlerMethodValidationException ex,
            HttpServletRequest request
    ) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getParameterValidationResults().forEach(result -> {
            String param = result.getMethodParameter().getParameterName();
            String key = param != null ? param : "param";
            result.getResolvableErrors().forEach(err -> {
                String msg = err.getDefaultMessage() != null ? err.getDefaultMessage() : "Valor no válido";
                fieldErrors.merge(key, msg, (a, b) -> a + "; " + b);
            });
        });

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
        return buildResponse(HttpStatus.BAD_REQUEST, mensajeValidacion, request, fieldErrors);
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
        Map<String, String> fieldErrors = parametro != null ? Map.of(parametro, mensaje) : Collections.emptyMap();
        return buildResponse(HttpStatus.BAD_REQUEST, mensaje, request, fieldErrors);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorResponseDTO> handleMissingParam(
            MissingServletRequestParameterException ex,
            HttpServletRequest request
    ) {
        String mensaje = "Falta el parámetro obligatorio '" + ex.getParameterName() + "'";
        log.warn("{} en {}", mensaje, request.getRequestURI());
        return buildResponse(HttpStatus.BAD_REQUEST, mensaje, request, Map.of(ex.getParameterName(), mensaje));
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ErrorResponseDTO> handleMissingPart(
            MissingServletRequestPartException ex,
            HttpServletRequest request
    ) {
        String mensaje = "Falta la parte multipart obligatoria '" + ex.getRequestPartName() + "'";
        log.warn("{} en {}", mensaje, request.getRequestURI());
        return buildResponse(HttpStatus.BAD_REQUEST, mensaje, request, Map.of(ex.getRequestPartName(), mensaje));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponseDTO> handleMessageNotReadable(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        log.warn("Cuerpo JSON ilegible o inválido en {}: {}", request.getRequestURI(), ex.getMessage());
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "El cuerpo de la petición JSON no es válido o contiene tipos incompatibles",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponseDTO> handleIllegalArgument(
            IllegalArgumentException ex,
            HttpServletRequest request
    ) {
        String mensaje = ex.getMessage() != null && !ex.getMessage().isBlank()
                ? ex.getMessage()
                : "Argumento no válido";
        log.warn("Argumento inválido en {}: {}", request.getRequestURI(), mensaje);
        return buildResponse(HttpStatus.BAD_REQUEST, mensaje, request, Collections.emptyMap());
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorResponseDTO> handleAuthenticationException(
            AuthenticationException ex,
            HttpServletRequest request
    ) {
        log.warn("Error de autenticación en {}: {}", request.getRequestURI(), ex.getMessage());
        return buildResponse(
                HttpStatus.UNAUTHORIZED,
                "No hay una sesión válida. Inicia sesión para continuar.",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponseDTO> handleAccessDeniedException(
            AccessDeniedException ex,
            HttpServletRequest request
    ) {
        log.warn("Acceso denegado (403) en {}: {}", request.getRequestURI(), ex.getMessage());
        String mensaje = ex.getMessage() != null && !ex.getMessage().isBlank()
                ? ex.getMessage()
                : "No tienes permisos para realizar esta acción";
        return buildResponse(HttpStatus.FORBIDDEN, mensaje, request, Collections.emptyMap());
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponseDTO> handleNoResourceFound(
            NoResourceFoundException ex,
            HttpServletRequest request
    ) {
        log.debug("Recurso no encontrado en {}: {}", request.getRequestURI(), ex.getMessage());
        return buildResponse(
                HttpStatus.NOT_FOUND,
                "Recurso no encontrado: " + request.getRequestURI(),
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponseDTO> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request
    ) {
        log.warn("Método HTTP no soportado ({}) en {}", ex.getMethod(), request.getRequestURI());
        return buildResponse(
                HttpStatus.METHOD_NOT_ALLOWED,
                "Método HTTP '" + ex.getMethod() + "' no permitido para este endpoint",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErrorResponseDTO> handleMediaTypeNotSupported(
            HttpMediaTypeNotSupportedException ex,
            HttpServletRequest request
    ) {
        log.warn("Content-Type no soportado ({}) en {}", ex.getContentType(), request.getRequestURI());
        return buildResponse(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Tipo de contenido no soportado",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler({ResourceAccessException.class, RestClientException.class})
    public ResponseEntity<ErrorResponseDTO> handleRestClientException(
            RestClientException ex,
            HttpServletRequest request
    ) {
        log.warn("Error de comunicación con proveedor externo en {}: {}", request.getRequestURI(), ex.getMessage());
        return buildResponse(
                HttpStatus.SERVICE_UNAVAILABLE,
                "El servicio de inteligencia artificial no está disponible temporalmente. Inténtalo de nuevo más tarde.",
                request,
                Collections.emptyMap()
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponseDTO> handleUnexpectedException(
            Exception ex,
            HttpServletRequest request
    ) {
        log.error("Error interno no controlado en {} {}", request.getMethod(), request.getRequestURI(), ex);
        return buildResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Ha ocurrido un error interno inesperado. Inténtalo de nuevo más tarde.",
                request,
                Collections.emptyMap()
        );
    }

    private ResponseEntity<ErrorResponseDTO> buildResponse(
            HttpStatus status,
            String message,
            HttpServletRequest request,
            Map<String, String> fieldErrors
    ) {
        ErrorResponseDTO body = ErrorResponseDTO.builder()
                .timestamp(Instant.now())
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(message)
                .path(request.getRequestURI())
                .fieldErrors(fieldErrors != null ? fieldErrors : Collections.emptyMap())
                .build();

        return ResponseEntity.status(status)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }
}
