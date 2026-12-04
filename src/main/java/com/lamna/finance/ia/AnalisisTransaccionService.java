package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.service.CategoriaService;
import com.lamna.shared.AsesorProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;
import org.springframework.util.Assert;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AnalisisTransaccionService {

    private static final String PROMPT_CATEGORIZADOR = "categorizador";

    private final ModelRouter modelRouter;
    private final AsesorProperties asesorProperties;
    private final CategoriaService categoriaService;

    public CategorizacionDTO categorizar(String concepto) {
        return categorizar(null, concepto, null);
    }

    public CategorizacionDTO categorizar(String concepto, TipoTransaccion tipo) {
        return categorizar(null, concepto, tipo);
    }

    public CategorizacionDTO categorizar(UUID usuarioId, String concepto, TipoTransaccion tipo) {
        log.info("Categorizando transacción con IA para el concepto '{}' (tipo={}, usuarioId={})",
                concepto, tipo, usuarioId);

        Map<String, String> catalogoCategorias = resolverCatalogoCategorias(usuarioId);
        String systemPrompt = construirSystemPrompt(catalogoCategorias);
        String tipoTexto = tipo != null ? tipo.name() : "NO_ESPECIFICADO";
        List<ChatClient> clientes = modelRouter.getClientesConFallback(TaskType.CATEGORIZAR_GASTO);

        for (int i = 0; i < clientes.size(); i++) {
            ChatClient cliente = clientes.get(i);
            int intento = i + 1;
            try {
                CategorizacionDTO resultado = cliente.prompt()
                        .system(systemPrompt)
                        .user(u -> u.text("Tipo de transacción: {tipo}\nConcepto: {concepto}")
                                .param("tipo", tipoTexto)
                                .param("concepto", concepto))
                        .call()
                        .entity(CategorizacionDTO.class);

                if (resultado == null || resultado.categoria() == null) {
                    throw new IllegalStateException("El modelo devolvió una categorización vacía o incompleta");
                }

                String categoriaNormalizada = validarCategoriaPermitida(resultado.categoria(), tipo, catalogoCategorias);
                CategorizacionDTO normalizado = CategorizacionDTO.builder()
                        .categoria(categoriaNormalizada)
                        .nivelConfianza(Math.max(0.0, Math.min(1.0, resultado.nivelConfianza())))
                        .justificacion(resultado.justificacion())
                        .build();

                log.info("Resultado de categorización para '{}' (proveedor {}/{}): categoria={}, confianza={}",
                        concepto, intento, clientes.size(), normalizado.categoria(), normalizado.nivelConfianza());
                return normalizado;
            } catch (Exception ex) {
                log.warn("Fallo al categorizar '{}' con el proveedor {}/{} ({}). Probando siguiente respaldo si existe.",
                        concepto, intento, clientes.size(), causaRaiz(ex).getMessage());
            }
        }

        throw new ProveedorNoDisponibleException(TaskType.CATEGORIZAR_GASTO);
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

    private static String validarCategoriaPermitida(
            String categoriaCruda,
            TipoTransaccion tipo,
            Map<String, String> catalogo
    ) {
        String clave = CategoriaService.normalizarClave(categoriaCruda);
        if (!catalogo.containsKey(clave)) {
            log.debug("Categoría '{}' no encontrada en el catálogo activo; usando OTROS como respaldo", categoriaCruda);
            return CategoriaTransaccion.OTROS.name();
        }
        if (tipo == TipoTransaccion.GASTO && CategoriaTransaccion.NOMINA.name().equals(clave)) {
            return CategoriaTransaccion.OTROS.name();
        }
        return clave;
    }

    private String construirSystemPrompt(Map<String, String> catalogoCategorias) {
        String promptBase = asesorProperties.systemPrompts().get(PROMPT_CATEGORIZADOR);
        Assert.hasText(promptBase,
                "Falta el system prompt 'lamna.asesor.system-prompts.categorizador' en la configuración");

        String categoriasPermitidas = catalogoCategorias.entrySet().stream()
                .map(entry -> entry.getKey() + " (" + entry.getValue() + ")")
                .collect(Collectors.joining(", "));

        return """
                %s

                Categorías activas del usuario (devuelve EXCLUSIVAMENTE la CLAVE exacta en mayúsculas): %s.
                Reglas obligatorias según el tipo de transacción:
                - Si el tipo es GASTO, NUNCA elijas NOMINA.
                - Si el tipo es INGRESO, prioriza NOMINA, AHORRO u OTROS.
                Indica un nivel de confianza entre 0.0 y 1.0 y una breve justificación en español.
                """.formatted(promptBase.trim(), categoriasPermitidas);
    }

    private static Throwable causaRaiz(Throwable t) {
        Throwable causa = t;
        while (causa.getCause() != null && causa.getCause() != causa) {
            causa = causa.getCause();
        }
        return causa;
    }
}
