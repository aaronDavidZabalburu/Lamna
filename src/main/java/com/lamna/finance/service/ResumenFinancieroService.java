package com.lamna.finance.service;

import com.lamna.finance.dto.EvolucionTemporalDTO;
import com.lamna.finance.dto.GastoPorCategoriaDTO;
import com.lamna.finance.dto.PeriodoFiltro;
import com.lamna.finance.dto.ResumenFinancieroDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.repository.projection.CategoriaTotalProjection;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ResumenFinancieroService {

    private static final BigDecimal CIEN = BigDecimal.valueOf(100);
    private static final BigDecimal CERO_MONETARIO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final List<String> FRANJAS_HORARIAS_DIA = List.of(
            "00:00", "04:00", "08:00", "12:00", "16:00", "20:00"
    );

    private final UsuarioRepository usuarioRepository;
    private final CuentaRepository cuentaRepository;
    private final TransaccionRepository transaccionRepository;
    private final TransaccionMapper transaccionMapper;
    private final TransaccionProgramadaService transaccionProgramadaService;

    public ResumenFinancieroDTO obtenerResumen(
            String emailUsuario,
            PeriodoFiltro periodo,
            LocalDate fechaReferencia,
            UUID cuentaId,
            String categoria,
            TipoTransaccion tipo
    ) {
        Usuario usuario = usuarioRepository.findByEmail(emailUsuario)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + emailUsuario));

        if (cuentaId != null && !cuentaRepository.tieneAccesoUsuario(cuentaId, usuario.getId())) {
            log.warn("Acceso denegado o cuenta inexistente: el usuario {} solicitó la cuenta {}", emailUsuario, cuentaId);
            throw new CuentaNoEncontradaException(cuentaId);
        }

        transaccionProgramadaService.procesarPendientesDeUsuario(usuario.getId());

        PeriodoFiltro periodoEfectivo = periodo != null ? periodo : PeriodoFiltro.MES;
        LocalDate referencia = fechaReferencia != null ? fechaReferencia : LocalDate.now();
        RangoFechas rango = calcularRango(periodoEfectivo, referencia);
        String categoriaFiltro = StringUtils.hasText(categoria)
                ? categoria.trim().toUpperCase(Locale.ROOT)
                : null;

        log.debug("Calculando resumen financiero para {} | periodo={}, rango=[{}, {}), cuentaId={}, categoria={}, tipo={}",
                emailUsuario, periodoEfectivo, rango.desde(), rango.hasta(), cuentaId, categoriaFiltro, tipo);

        List<Transaccion> transacciones = transaccionRepository.findFiltradas(
                usuario.getId(), rango.desde(), rango.hasta(), cuentaId, categoriaFiltro, tipo);

        List<CategoriaTotalProjection> proyeccionesCategoria = transaccionRepository.sumarGastosPorCategoria(
                usuario.getId(), rango.desde(), rango.hasta(), cuentaId, categoriaFiltro);

        List<TipoTotalProjection> proyeccionesTipo = transaccionRepository.sumarPorTipo(
                usuario.getId(), rango.desde(), rango.hasta(), cuentaId, categoriaFiltro);

        LocalDate hoy = LocalDate.now();
        long movimientosHoy = transaccionRepository.countMovimientosEnRango(
                usuario.getId(), hoy.atStartOfDay(), hoy.plusDays(1).atStartOfDay());

        Map<TipoTransaccion, BigDecimal> totalesPorTipo = new EnumMap<>(TipoTransaccion.class);
        for (TipoTotalProjection proyeccion : proyeccionesTipo) {
            if (proyeccion.getTipo() != null && proyeccion.getTotal() != null) {
                totalesPorTipo.put(proyeccion.getTipo(), proyeccion.getTotal());
            }
        }

        BigDecimal totalIngresos = totalesPorTipo.getOrDefault(TipoTransaccion.INGRESO, BigDecimal.ZERO);
        BigDecimal totalGastos = totalesPorTipo.getOrDefault(TipoTransaccion.GASTO, BigDecimal.ZERO);
        BigDecimal balanceNeto = totalIngresos.subtract(totalGastos);

        List<GastoPorCategoriaDTO> gastosPorCategoria = proyeccionesCategoria.stream()
                .map(proyeccion -> {
                    BigDecimal totalCategoria = proyeccion.getTotal() != null ? proyeccion.getTotal() : BigDecimal.ZERO;
                    return GastoPorCategoriaDTO.builder()
                            .categoria(proyeccion.getCategoria())
                            .total(totalCategoria)
                            .cantidad(proyeccion.getCantidad())
                            .porcentaje(calcularPorcentaje(totalCategoria, totalGastos))
                            .build();
                })
                .toList();

        List<EvolucionTemporalDTO> evolucionTemporal = construirEvolucionTemporal(
                periodoEfectivo, rango, transacciones);

        List<TransaccionResponseDTO> transaccionesDTO = transacciones.stream()
                .map(transaccionMapper::toResponseDTO)
                .toList();

        return ResumenFinancieroDTO.builder()
                .periodo(periodoEfectivo)
                .fechaReferencia(referencia)
                .fechaInicio(rango.fechaInicio())
                .fechaFin(rango.fechaFin())
                .totalIngresos(totalIngresos)
                .totalGastos(totalGastos)
                .balanceNeto(balanceNeto)
                .movimientosHoy(movimientosHoy)
                .gastosPorCategoria(gastosPorCategoria)
                .evolucionTemporal(evolucionTemporal)
                .transacciones(transaccionesDTO)
                .build();
    }

    private RangoFechas calcularRango(PeriodoFiltro periodo, LocalDate referencia) {
        return switch (periodo) {
            case DIA -> new RangoFechas(
                    referencia,
                    referencia,
                    referencia.atStartOfDay(),
                    referencia.plusDays(1).atStartOfDay()
            );
            case SEMANA -> {
                LocalDate lunes = referencia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                LocalDate domingo = lunes.plusDays(6);
                yield new RangoFechas(
                        lunes,
                        domingo,
                        lunes.atStartOfDay(),
                        lunes.plusWeeks(1).atStartOfDay()
                );
            }
            case MES -> {
                LocalDate primerDia = referencia.withDayOfMonth(1);
                LocalDate ultimoDia = referencia.withDayOfMonth(referencia.lengthOfMonth());
                yield new RangoFechas(
                        primerDia,
                        ultimoDia,
                        primerDia.atStartOfDay(),
                        primerDia.plusMonths(1).atStartOfDay()
                );
            }
        };
    }

    private double calcularPorcentaje(BigDecimal parcial, BigDecimal total) {
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return 0.0;
        }
        return parcial.multiply(CIEN)
                .divide(total, 1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private List<EvolucionTemporalDTO> construirEvolucionTemporal(
            PeriodoFiltro periodo,
            RangoFechas rango,
            List<Transaccion> transacciones
    ) {
        if (periodo == PeriodoFiltro.DIA) {
            return construirEvolucionDiaria(rango.fechaInicio(), transacciones);
        }
        return construirEvolucionPorDias(periodo, rango, transacciones);
    }

    private List<EvolucionTemporalDTO> construirEvolucionDiaria(
            LocalDate fecha,
            List<Transaccion> transacciones
    ) {
        BigDecimal[] ingresos = new BigDecimal[FRANJAS_HORARIAS_DIA.size()];
        BigDecimal[] gastos = new BigDecimal[FRANJAS_HORARIAS_DIA.size()];
        Arrays.fill(ingresos, CERO_MONETARIO);
        Arrays.fill(gastos, CERO_MONETARIO);

        for (Transaccion t : transacciones) {
            if (t.getFecha() == null || t.getImporte() == null) {
                continue;
            }
            int franja = t.getFecha().getHour() / 4;
            if (t.getTipo() == TipoTransaccion.INGRESO) {
                ingresos[franja] = ingresos[franja].add(t.getImporte());
            } else if (t.getTipo() == TipoTransaccion.GASTO) {
                gastos[franja] = gastos[franja].add(t.getImporte());
            }
        }

        List<EvolucionTemporalDTO> resultado = new ArrayList<>(FRANJAS_HORARIAS_DIA.size());
        for (int i = 0; i < FRANJAS_HORARIAS_DIA.size(); i++) {
            resultado.add(EvolucionTemporalDTO.builder()
                    .etiqueta(FRANJAS_HORARIAS_DIA.get(i))
                    .fecha(fecha)
                    .ingresos(ingresos[i])
                    .gastos(gastos[i])
                    .build());
        }
        return resultado;
    }

    private List<EvolucionTemporalDTO> construirEvolucionPorDias(
            PeriodoFiltro periodo,
            RangoFechas rango,
            List<Transaccion> transacciones
    ) {
        Map<LocalDate, BigDecimal> ingresosPorDia = new LinkedHashMap<>();
        Map<LocalDate, BigDecimal> gastosPorDia = new LinkedHashMap<>();

        for (LocalDate dia = rango.fechaInicio(); !dia.isAfter(rango.fechaFin()); dia = dia.plusDays(1)) {
            ingresosPorDia.put(dia, CERO_MONETARIO);
            gastosPorDia.put(dia, CERO_MONETARIO);
        }

        for (Transaccion t : transacciones) {
            if (t.getFecha() == null || t.getImporte() == null) {
                continue;
            }
            LocalDate dia = t.getFecha().toLocalDate();
            if (!ingresosPorDia.containsKey(dia)) {
                continue;
            }
            if (t.getTipo() == TipoTransaccion.INGRESO) {
                ingresosPorDia.merge(dia, t.getImporte(), BigDecimal::add);
            } else if (t.getTipo() == TipoTransaccion.GASTO) {
                gastosPorDia.merge(dia, t.getImporte(), BigDecimal::add);
            }
        }

        List<EvolucionTemporalDTO> resultado = new ArrayList<>(ingresosPorDia.size());
        for (LocalDate dia : ingresosPorDia.keySet()) {
            String etiqueta = periodo == PeriodoFiltro.SEMANA
                    ? formatearDiaSemana(dia)
                    : String.format("%02d", dia.getDayOfMonth());

            resultado.add(EvolucionTemporalDTO.builder()
                    .etiqueta(etiqueta)
                    .fecha(dia)
                    .ingresos(ingresosPorDia.get(dia))
                    .gastos(gastosPorDia.get(dia))
                    .build());
        }
        return resultado;
    }

    private String formatearDiaSemana(LocalDate dia) {
        String diaCorto = switch (dia.getDayOfWeek()) {
            case MONDAY -> "Lun";
            case TUESDAY -> "Mar";
            case WEDNESDAY -> "Mié";
            case THURSDAY -> "Jue";
            case FRIDAY -> "Vie";
            case SATURDAY -> "Sáb";
            case SUNDAY -> "Dom";
        };
        return String.format("%s %02d", diaCorto, dia.getDayOfMonth());
    }

    private record RangoFechas(
            LocalDate fechaInicio,
            LocalDate fechaFin,
            LocalDateTime desde,
            LocalDateTime hasta
    ) {
    }
}
