package com.lamna.finance.ia;

import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.shared.AsesorProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;
import org.springframework.util.Assert;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AnalisisTransaccionService {

    private static final String PROMPT_CATEGORIZADOR = "categorizador";

    private final ModelRouter modelRouter;
    private final AsesorProperties asesorProperties;

    public CategorizacionDTO categorizar(String concepto) {
        return categorizar(concepto, null);
    }

    public CategorizacionDTO categorizar(String concepto, TipoTransaccion tipo) {
        log.info("Categorizando transacción con IA para el concepto '{}' (tipo={})", concepto, tipo);

        String systemPrompt = construirSystemPrompt();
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

                log.info("Resultado de categorización para '{}' (proveedor {}/{}): categoria={}, confianza={}",
                        concepto, intento, clientes.size(), resultado.categoria(), resultado.nivelConfianza());
                return resultado;
            } catch (Exception ex) {
                log.warn("Fallo al categorizar '{}' con el proveedor {}/{} ({}). Probando siguiente respaldo si existe.",
                        concepto, intento, clientes.size(), causaRaiz(ex).getMessage());
            }
        }

        throw new ProveedorNoDisponibleException(TaskType.CATEGORIZAR_GASTO);
    }

    private String construirSystemPrompt() {
        String promptBase = asesorProperties.systemPrompts().get(PROMPT_CATEGORIZADOR);
        Assert.hasText(promptBase,
                "Falta el system prompt 'lamna.asesor.system-prompts.categorizador' en la configuración");

        String categoriasPermitidas = Arrays.stream(CategoriaTransaccion.values())
                .map(Enum::name)
                .collect(Collectors.joining(", "));

        return """
                %s

                Categorías permitidas (elige exclusivamente una de estas opciones exactas): %s.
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
