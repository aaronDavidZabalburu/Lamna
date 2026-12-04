package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.exception.DocumentoInvalidoException;
import com.lamna.finance.service.CategoriaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.content.Media;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeTypeUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Lectura multimodal (imagen o PDF) de facturas, tickets y recibos con Gemini.
 * Devuelve una propuesta estructurada que el usuario debe aceptar o denegar;
 * este servicio nunca persiste movimientos.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AnalisisDocumentoService {

    static final Set<String> TIPOS_PERMITIDOS = Set.of(
            "image/jpeg", "image/png", "image/webp", "application/pdf");

    private final ModelRouter modelRouter;
    private final CategoriaService categoriaService;

    public DocumentoExtraccionDTO analizarDocumento(MultipartFile archivo) {
        return analizarDocumento(null, archivo);
    }

    public DocumentoExtraccionDTO analizarDocumento(UUID usuarioId, MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new DocumentoInvalidoException("El archivo adjunto está vacío");
        }
        String contentType = normalizarContentType(archivo.getContentType());
        if (!TIPOS_PERMITIDOS.contains(contentType)) {
            throw new DocumentoInvalidoException(
                    "Formato no soportado (" + contentType + "). Usa JPG, PNG, WEBP o PDF");
        }

        byte[] bytes;
        try {
            bytes = archivo.getBytes();
        } catch (IOException ex) {
            throw new DocumentoInvalidoException("No se pudo leer el archivo adjunto", ex);
        }

        log.info("Analizando documento '{}' ({} bytes, {}) con IA multimodal (usuarioId={})",
                archivo.getOriginalFilename(), bytes.length, contentType, usuarioId);

        Map<String, String> catalogoCategorias = resolverCatalogoCategorias(usuarioId);
        Media media = new Media(MimeTypeUtils.parseMimeType(contentType), new ByteArrayResource(bytes));
        ChatClient cliente = modelRouter.getCliente(TaskType.ANALIZAR_DOCUMENTO);

        DocumentoExtraccionDTO resultado;
        try {
            resultado = cliente.prompt()
                    .system(construirSystemPrompt(catalogoCategorias))
                    .user(u -> u.text("Analiza el documento adjunto y extrae el movimiento financiero principal. "
                                    + "Fecha de hoy: " + LocalDate.now() + ".")
                            .media(media))
                    .call()
                    .entity(DocumentoExtraccionDTO.class);
        } catch (Exception ex) {
            log.error("Fallo del proveedor IA al analizar el documento '{}': {}",
                    archivo.getOriginalFilename(), ex.getMessage(), ex);
            throw new ProveedorNoDisponibleException(TaskType.ANALIZAR_DOCUMENTO);
        }

        if (resultado == null) {
            throw new DocumentoInvalidoException("La IA no devolvió ningún resultado para el documento");
        }
        DocumentoExtraccionDTO normalizado = normalizar(resultado, catalogoCategorias);
        log.info("Extracción de '{}': financiero={}, importe={}, tipo={}, categoria={}, fecha={}, confianza={}",
                archivo.getOriginalFilename(), normalizado.esDocumentoFinanciero(), normalizado.importe(),
                normalizado.tipo(), normalizado.categoria(), normalizado.fechaDetectada(),
                normalizado.nivelConfianza());
        return normalizado;
    }

    DocumentoExtraccionDTO normalizar(DocumentoExtraccionDTO dto, Map<String, String> catalogoCategorias) {
        LocalDate hoy = LocalDate.now();
        LocalDate fecha = dto.fechaDetectada();
        if (fecha != null && fecha.isAfter(hoy)) {
            log.debug("Fecha detectada futura ({}) ajustada a hoy ({})", fecha, hoy);
            fecha = hoy;
        }
        BigDecimal importe = dto.importe() != null
                ? dto.importe().abs().setScale(2, RoundingMode.HALF_UP)
                : null;
        double confianza = Math.max(0.0, Math.min(1.0, dto.nivelConfianza()));

        String categoria = null;
        if (dto.esDocumentoFinanciero()) {
            String claveNormalizada = CategoriaService.normalizarClave(dto.categoria());
            categoria = catalogoCategorias.containsKey(claveNormalizada)
                    ? claveNormalizada
                    : CategoriaTransaccion.OTROS.name();
        }

        String concepto = dto.concepto() != null ? dto.concepto().trim() : null;
        if (concepto != null && concepto.length() > 255) {
            concepto = concepto.substring(0, 255);
        }
        return dto.toBuilder()
                .fechaDetectada(fecha)
                .importe(importe)
                .nivelConfianza(confianza)
                .categoria(categoria)
                .concepto(concepto)
                .build();
    }

    private Map<String, String> resolverCatalogoCategorias(UUID usuarioId) {
        Map<String, String> mapa = new LinkedHashMap<>();
        if (usuarioId != null && categoriaService != null) {
            List<CategoriaResponseDTO> categoriasUsuario = categoriaService.listarCategorias(usuarioId);
            for (CategoriaResponseDTO cat : categoriasUsuario) {
                mapa.put(cat.clave(), cat.nombre());
            }
        }
        if (mapa.isEmpty()) {
            Arrays.stream(CategoriaTransaccion.values())
                    .forEach(cat -> mapa.put(cat.name(), cat.getNombre()));
        }
        return mapa;
    }

    private static String normalizarContentType(String contentType) {
        if (!StringUtils.hasText(contentType)) {
            return "desconocido";
        }
        String base = contentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        return "image/jpg".equals(base) ? "image/jpeg" : base;
    }

    private static String construirSystemPrompt(Map<String, String> catalogoCategorias) {
        String categorias = catalogoCategorias.entrySet().stream()
                .map(entry -> entry.getKey() + " (" + entry.getValue() + ")")
                .collect(Collectors.joining(", "));
        return """
                Eres un extractor experto de datos de facturas, tickets de compra, recibos y nóminas en español.
                Si la imagen o PDF NO es un documento financiero, devuelve esDocumentoFinanciero=false,
                deja el resto de campos a null, nivelConfianza=0 y explica el motivo en justificacion.
                Si lo es, devuelve esDocumentoFinanciero=true y:
                - concepto: comercio o emisor y descripción breve (máximo 60 caracteres).
                - importe: total final pagado, positivo, con punto decimal y sin símbolo de moneda.
                - tipo: GASTO para compras o facturas; INGRESO para nóminas, devoluciones o cobros.
                - categoria: devuelve EXCLUSIVAMENTE la CLAVE exacta en mayúsculas de una de estas categorías activas del usuario: %s. Nunca NOMINA si el tipo es GASTO.
                - fechaDetectada: fecha del documento en formato ISO yyyy-MM-dd (null si no aparece).
                - nivelConfianza: entre 0.0 y 1.0.
                - justificacion: una frase breve en español.
                No inventes datos que no aparezcan en el documento.
                """.formatted(categorias);
    }
}
