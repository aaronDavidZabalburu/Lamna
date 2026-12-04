package com.lamna.finance.service;

import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CrearCategoriaDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.CategoriaUsuario;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CategoriaInvalidaException;
import com.lamna.finance.exception.CategoriaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.repository.CategoriaUsuarioRepository;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoriaService {

    public static final List<String> ICONOS_DISPONIBLES = List.of(
            "shopping_cart",
            "restaurant",
            "local_bar",
            "local_cafe",
            "home",
            "directions_car",
            "flight",
            "confirmation_number",
            "sports_esports",
            "fitness_center",
            "medical_services",
            "subscriptions",
            "checkroom",
            "pets",
            "school",
            "bolt",
            "build",
            "payments",
            "savings",
            "redeem",
            "more_horiz",
            "swap_horiz"
    );

    private static final List<String> PALETA_COLORES = List.of(
            "#38BDF8",
            "#818CF8",
            "#60A5FA",
            "#2DD4BF",
            "#A78BFA",
            "#34D399",
            "#F472B6",
            "#FBBF24",
            "#22D3EE",
            "#94A3B8"
    );

    private static final Pattern PATRON_COLOR_HEX = Pattern.compile("^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$");

    private final CategoriaUsuarioRepository categoriaUsuarioRepository;
    private final UsuarioRepository usuarioRepository;
    private final CuentaRepository cuentaRepository;
    private final TransaccionRepository transaccionRepository;
    private final TransaccionProgramadaRepository transaccionProgramadaRepository;

    @Transactional(rollbackFor = Exception.class)
    public void asegurarCategoriasPorDefecto(UUID usuarioId) {
        if (usuarioId == null || categoriaUsuarioRepository.existsByUsuarioId(usuarioId)) {
            return;
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNoEncontradoException(usuarioId));

        List<CategoriaUsuario> semillas = Arrays.stream(CategoriaTransaccion.values())
                .map(cat -> CategoriaUsuario.builder()
                        .clave(cat.name())
                        .nombre(cat.getNombre())
                        .icono(cat.getIcono())
                        .colorHex(cat.getColorHex())
                        .sistema(true)
                        .usuario(usuario)
                        .build())
                .toList();

        categoriaUsuarioRepository.saveAll(semillas);
        log.info("Sembradas {} categorías por defecto para el usuario {}", semillas.size(), usuarioId);
    }

    @Transactional(rollbackFor = Exception.class)
    public List<CategoriaResponseDTO> listarCategorias(UUID usuarioId) {
        asegurarCategoriasPorDefecto(usuarioId);
        return categoriaUsuarioRepository.findByUsuarioIdOrderBySistemaDescNombreAsc(usuarioId).stream()
                .map(CategoriaService::toResponseDTO)
                .toList();
    }

    public List<String> listarIconosDisponibles() {
        return ICONOS_DISPONIBLES;
    }

    @Transactional(rollbackFor = Exception.class)
    public CategoriaResponseDTO crearCategoria(UUID usuarioId, CrearCategoriaDTO dto) {
        asegurarCategoriasPorDefecto(usuarioId);

        String nombreLimpio = dto.nombre() != null ? dto.nombre().trim() : "";
        String clave = normalizarClave(nombreLimpio);
        if (clave.isEmpty()) {
            throw new CategoriaInvalidaException("El nombre de la categoría debe contener caracteres alfanuméricos");
        }
        if (TransaccionService.CATEGORIA_TRANSFERENCIA.equals(clave)) {
            throw new CategoriaInvalidaException("El nombre 'Transferencia' está reservado por el sistema");
        }

        String iconoLimpio = dto.icono() != null ? dto.icono().trim() : "";
        if (!ICONOS_DISPONIBLES.contains(iconoLimpio)) {
            throw new CategoriaInvalidaException("El icono '" + iconoLimpio + "' no pertenece al catálogo permitido");
        }

        if (categoriaUsuarioRepository.existsByUsuarioIdAndClave(usuarioId, clave)) {
            throw new CategoriaInvalidaException("Ya existe una categoría con el nombre '" + nombreLimpio + "'");
        }

        String colorHex = resolverColorHex(dto.colorHex(), clave);
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNoEncontradoException(usuarioId));

        CategoriaUsuario nueva = CategoriaUsuario.builder()
                .clave(clave)
                .nombre(nombreLimpio)
                .icono(iconoLimpio)
                .colorHex(colorHex)
                .sistema(false)
                .usuario(usuario)
                .build();

        CategoriaUsuario guardada = categoriaUsuarioRepository.save(nueva);
        log.info("Categoría personalizada '{}' (clave={}, icono={}) creada para el usuario {}",
                guardada.getNombre(), guardada.getClave(), guardada.getIcono(), usuarioId);
        return toResponseDTO(guardada);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarCategoria(UUID categoriaId, UUID usuarioId) {
        log.info("Solicitada eliminación de categoría {} por usuario {}", categoriaId, usuarioId);

        CategoriaUsuario categoria = categoriaUsuarioRepository.findById(categoriaId)
                .orElseThrow(() -> new CategoriaNoEncontradaException(categoriaId));

        if (categoria.getUsuario() == null || !usuarioId.equals(categoria.getUsuario().getId())) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó eliminar la categoría {} de otro propietario",
                    usuarioId, categoriaId);
            throw new CategoriaNoEncontradaException(categoriaId);
        }

        if (categoria.isSistema()) {
            throw new CategoriaInvalidaException("No se pueden eliminar las categorías base del sistema");
        }

        List<UUID> cuentaIds = cuentaRepository.findAllAccesiblesByUsuarioId(usuarioId).stream()
                .map(Cuenta::getId)
                .toList();

        if (!cuentaIds.isEmpty()) {
            int txReasignadas = transaccionRepository.reasignarCategoriaEnCuentas(
                    cuentaIds, categoria.getClave(), CategoriaTransaccion.OTROS.name());
            int progReasignadas = transaccionProgramadaRepository.reasignarCategoriaEnCuentas(
                    cuentaIds, categoria.getClave(), CategoriaTransaccion.OTROS.name());
            log.info("Categoría '{}' reasignada a OTROS antes de eliminar: {} movimientos, {} reglas programadas",
                    categoria.getClave(), txReasignadas, progReasignadas);
        }

        categoriaUsuarioRepository.delete(categoria);
        log.info("Categoría personalizada {} ('{}') eliminada correctamente", categoriaId, categoria.getClave());
    }

    public static String normalizarClave(String texto) {
        if (!StringUtils.hasText(texto)) {
            return "";
        }
        String sinAcentos = Normalizer.normalize(texto.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        String limpia = sinAcentos.toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
        return limpia.length() > 60 ? limpia.substring(0, 60) : limpia;
    }

    private static String resolverColorHex(String colorRaw, String clave) {
        if (!StringUtils.hasText(colorRaw)) {
            int indice = Math.floorMod(clave.hashCode(), PALETA_COLORES.size());
            return PALETA_COLORES.get(indice);
        }
        String limpio = colorRaw.trim().toUpperCase(Locale.ROOT);
        if (!PATRON_COLOR_HEX.matcher(limpio).matches()) {
            throw new CategoriaInvalidaException("El color debe tener formato hexadecimal válido (ej. #38BDF8)");
        }
        return limpio;
    }

    private static CategoriaResponseDTO toResponseDTO(CategoriaUsuario entity) {
        return CategoriaResponseDTO.builder()
                .id(entity.getId())
                .clave(entity.getClave())
                .nombre(entity.getNombre())
                .icono(entity.getIcono())
                .colorHex(entity.getColorHex())
                .sistema(entity.isSistema())
                .build();
    }
}
