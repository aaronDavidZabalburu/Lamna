package com.lamna.finance.service;

import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CrearTransaccionProgramadaDTO;
import com.lamna.finance.dto.TransaccionProgramadaResponseDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TransaccionProgramada;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TransaccionProgramadaService {

    private static final int MAX_CICLOS_POR_EJECUCION = 12;

    private final TransaccionProgramadaRepository transaccionProgramadaRepository;
    private final CuentaRepository cuentaRepository;
    private final TransaccionService transaccionService;
    private final ObjectProvider<TransaccionProgramadaService> selfProvider;
    private final ObjectProvider<PlatformTransactionManager> transactionManagerProvider;

    public LocalDate calcularPrimeraEjecucion(
            FrecuenciaProgramada frecuencia,
            Integer diaEjecucion,
            Integer mesEjecucion,
            LocalDate hoy
    ) {
        if (frecuencia == null) {
            throw new FechaTransaccionInvalidaException("La frecuencia de programación es obligatoria");
        }
        if (diaEjecucion == null) {
            throw new FechaTransaccionInvalidaException("El día de ejecución es obligatorio");
        }

        LocalDate referencia = hoy != null ? hoy : LocalDate.now();

        return switch (frecuencia) {
            case MENSUAL -> {
                validarDiaDelMes(diaEjecucion);
                YearMonth mesActual = YearMonth.from(referencia);
                LocalDate candidata = mesActual.atDay(Math.min(diaEjecucion, mesActual.lengthOfMonth()));
                if (candidata.isBefore(referencia)) {
                    YearMonth mesSiguiente = mesActual.plusMonths(1);
                    yield mesSiguiente.atDay(Math.min(diaEjecucion, mesSiguiente.lengthOfMonth()));
                }
                yield candidata;
            }
            case SEMANAL -> {
                if (diaEjecucion < 1 || diaEjecucion > 7) {
                    throw new FechaTransaccionInvalidaException(
                            "Para frecuencia semanal, el día de ejecución debe estar entre 1 (lunes) y 7 (domingo)");
                }
                yield referencia.with(TemporalAdjusters.nextOrSame(DayOfWeek.of(diaEjecucion)));
            }
            case ANUAL -> {
                validarDiaDelMes(diaEjecucion);
                int mes = mesEjecucion != null ? mesEjecucion : referencia.getMonthValue();
                if (mes < 1 || mes > 12) {
                    throw new FechaTransaccionInvalidaException("El mes de ejecución debe estar entre 1 y 12");
                }
                YearMonth ymActual = YearMonth.of(referencia.getYear(), mes);
                LocalDate candidata = ymActual.atDay(Math.min(diaEjecucion, ymActual.lengthOfMonth()));
                if (candidata.isBefore(referencia)) {
                    YearMonth ymSiguiente = YearMonth.of(referencia.getYear() + 1, mes);
                    yield ymSiguiente.atDay(Math.min(diaEjecucion, ymSiguiente.lengthOfMonth()));
                }
                yield candidata;
            }
        };
    }

    public LocalDate calcularSiguienteEjecucion(
            FrecuenciaProgramada frecuencia,
            Integer diaEjecucion,
            Integer mesEjecucion,
            LocalDate fechaEjecutada
    ) {
        if (frecuencia == null || diaEjecucion == null || fechaEjecutada == null) {
            throw new FechaTransaccionInvalidaException("Parámetros insuficientes para calcular la próxima ejecución");
        }

        return switch (frecuencia) {
            case MENSUAL -> {
                validarDiaDelMes(diaEjecucion);
                YearMonth siguienteMes = YearMonth.from(fechaEjecutada).plusMonths(1);
                yield siguienteMes.atDay(Math.min(diaEjecucion, siguienteMes.lengthOfMonth()));
            }
            case SEMANAL -> {
                if (diaEjecucion < 1 || diaEjecucion > 7) {
                    throw new FechaTransaccionInvalidaException(
                            "Para frecuencia semanal, el día de ejecución debe estar entre 1 (lunes) y 7 (domingo)");
                }
                yield fechaEjecutada.plusWeeks(1);
            }
            case ANUAL -> {
                validarDiaDelMes(diaEjecucion);
                int mes = mesEjecucion != null ? mesEjecucion : fechaEjecutada.getMonthValue();
                if (mes < 1 || mes > 12) {
                    throw new FechaTransaccionInvalidaException("El mes de ejecución debe estar entre 1 y 12");
                }
                YearMonth ymSiguiente = YearMonth.of(fechaEjecutada.getYear() + 1, mes);
                yield ymSiguiente.atDay(Math.min(diaEjecucion, ymSiguiente.lengthOfMonth()));
            }
        };
    }

    public TransaccionProgramadaResponseDTO crearProgramada(UUID usuarioId, CrearTransaccionProgramadaDTO dto) {
        log.info("Creando regla programada '{}' ({} - {} · {}) para el usuario {}",
                dto.concepto(), dto.tipo(), dto.importe(), dto.frecuencia(), usuarioId);

        if (!cuentaRepository.tieneAccesoUsuario(dto.cuentaId(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó programar una regla en la cuenta ajena {}",
                    usuarioId, dto.cuentaId());
            throw new CuentaNoEncontradaException(dto.cuentaId());
        }

        Cuenta cuenta = cuentaRepository.findById(dto.cuentaId())
                .orElseThrow(() -> new CuentaNoEncontradaException(dto.cuentaId()));

        LocalDate hoy = LocalDate.now();
        Integer mesNormalizado = dto.frecuencia() == FrecuenciaProgramada.ANUAL
                ? (dto.mesEjecucion() != null ? dto.mesEjecucion() : hoy.getMonthValue())
                : null;

        LocalDate proxima = calcularPrimeraEjecucion(dto.frecuencia(), dto.diaEjecucion(), mesNormalizado, hoy);

        TransaccionProgramada nueva = TransaccionProgramada.builder()
                .concepto(dto.concepto().trim())
                .importe(dto.importe())
                .tipo(dto.tipo())
                .categoria(dto.categoria() != null ? dto.categoria() : CategoriaTransaccion.OTROS)
                .frecuencia(dto.frecuencia())
                .diaEjecucion(dto.diaEjecucion())
                .mesEjecucion(mesNormalizado)
                .proximaEjecucion(proxima)
                .activa(true)
                .cuenta(cuenta)
                .build();

        TransaccionProgramada guardada = transaccionProgramadaRepository.save(nueva);
        log.info("Transacción programada {} creada con próxima ejecución {}", guardada.getId(), guardada.getProximaEjecucion());

        if (!guardada.getProximaEjecucion().isAfter(hoy)) {
            self().ejecutarReglaIndividual(guardada.getId(), hoy);
            guardada = transaccionProgramadaRepository.findById(guardada.getId()).orElse(guardada);
        }

        return toResponseDTO(guardada, cuenta.getId(), cuenta.getNombre());
    }

    @Transactional(readOnly = true)
    public List<TransaccionProgramadaResponseDTO> listarPorUsuario(UUID usuarioId) {
        log.debug("Listando transacciones programadas del usuario {}", usuarioId);
        return transaccionProgramadaRepository.findByUsuarioIdOrderByProximaEjecucion(usuarioId).stream()
                .map(this::toResponseDTO)
                .toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public TransaccionProgramadaResponseDTO alternarActiva(UUID id, UUID usuarioId) {
        log.info("Solicitado cambio de estado para transacción programada {} por el usuario {}", id, usuarioId);

        TransaccionProgramada regla = transaccionProgramadaRepository.findById(id)
                .orElseThrow(() -> new TransaccionNoEncontradaException(id));

        if (!perteneceAUsuario(regla, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó modificar la transacción programada {} de otro propietario",
                    usuarioId, id);
            throw new TransaccionNoEncontradaException(id);
        }

        boolean nuevoEstado = !regla.isActiva();
        regla.setActiva(nuevoEstado);
        regla.setUltimoError(null);

        LocalDate hoy = LocalDate.now();
        if (nuevoEstado && regla.getProximaEjecucion().isBefore(hoy)) {
            regla.setProximaEjecucion(calcularPrimeraEjecucion(
                    regla.getFrecuencia(),
                    regla.getDiaEjecucion(),
                    regla.getMesEjecucion(),
                    hoy
            ));
        }

        TransaccionProgramada guardada = transaccionProgramadaRepository.save(regla);
        log.info("Transacción programada {} actualizada: activa={}, proximaEjecucion={}",
                id, guardada.isActiva(), guardada.getProximaEjecucion());

        return toResponseDTO(guardada);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarProgramada(UUID id, UUID usuarioId) {
        log.info("Solicitada eliminación de transacción programada {} por el usuario {}", id, usuarioId);

        TransaccionProgramada regla = transaccionProgramadaRepository.findById(id)
                .orElseThrow(() -> new TransaccionNoEncontradaException(id));

        if (!perteneceAUsuario(regla, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó eliminar la transacción programada {} de otro propietario",
                    usuarioId, id);
            throw new TransaccionNoEncontradaException(id);
        }

        transaccionProgramadaRepository.delete(regla);
        log.info("Transacción programada {} eliminada por el usuario {}", id, usuarioId);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int ejecutarReglaIndividual(UUID reglaId, LocalDate hoy) {
        LocalDate fechaCorte = hoy != null ? hoy : LocalDate.now();
        TransaccionProgramada regla = transaccionProgramadaRepository.findById(reglaId).orElse(null);

        if (regla == null || !regla.isActiva()) {
            return 0;
        }

        int ejecutadas = 0;
        int ciclos = 0;
        UUID cuentaId = regla.getCuenta().getId();

        while (regla.isActiva()
                && regla.getProximaEjecucion() != null
                && !regla.getProximaEjecucion().isAfter(fechaCorte)
                && ciclos < MAX_CICLOS_POR_EJECUCION) {
            ciclos++;
            LocalDate fechaEjecucion = regla.getProximaEjecucion();

            CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                    .cuentaId(cuentaId)
                    .concepto(regla.getConcepto())
                    .importe(regla.getImporte())
                    .tipo(regla.getTipo())
                    .categoria(regla.getCategoria())
                    .fecha(fechaEjecucion)
                    .build();

            try {
                ejecutarEnTransaccionAislada(() -> transaccionService.crearTransaccion(dto));
                regla.setUltimaEjecucion(fechaEjecucion);
                regla.setProximaEjecucion(calcularSiguienteEjecucion(
                        regla.getFrecuencia(),
                        regla.getDiaEjecucion(),
                        regla.getMesEjecucion(),
                        fechaEjecucion
                ));
                regla.setUltimoError(null);
                ejecutadas++;
                log.info("Transacción programada {} ejecutada para {}. Próxima ejecución: {}",
                        reglaId, fechaEjecucion, regla.getProximaEjecucion());
            } catch (SaldoInsuficienteException ex) {
                String mensajeError = "Saldo insuficiente el " + fechaEjecucion;
                log.warn("Regla programada {} omitida el {}: {}", reglaId, fechaEjecucion, ex.getMessage());
                regla.setUltimoError(mensajeError);
                regla.setProximaEjecucion(calcularSiguienteEjecucion(
                        regla.getFrecuencia(),
                        regla.getDiaEjecucion(),
                        regla.getMesEjecucion(),
                        fechaEjecucion
                ));
                break;
            }
        }

        if (ciclos > 0) {
            transaccionProgramadaRepository.save(regla);
        }

        return ejecutadas;
    }

    @Scheduled(cron = "0 5 0 * * *")
    public void procesarTodasPendientes() {
        LocalDate hoy = LocalDate.now();
        List<TransaccionProgramada> pendientes = transaccionProgramadaRepository.findPendientesHasta(hoy);
        if (pendientes.isEmpty()) {
            log.debug("No hay transacciones programadas pendientes hasta {}", hoy);
            return;
        }

        log.info("Procesando {} transacciones programadas pendientes hasta {}", pendientes.size(), hoy);
        int totalEjecutadas = 0;
        for (TransaccionProgramada regla : pendientes) {
            try {
                totalEjecutadas += self().ejecutarReglaIndividual(regla.getId(), hoy);
            } catch (Exception ex) {
                log.error("Error inesperado al ejecutar la regla programada {}: {}", regla.getId(), ex.getMessage(), ex);
            }
        }
        log.info("Finalizado procesamiento programado diario. Movimientos generados: {}", totalEjecutadas);
    }

    public int procesarPendientesDeUsuario(UUID usuarioId) {
        LocalDate hoy = LocalDate.now();
        List<TransaccionProgramada> pendientes = transaccionProgramadaRepository.findPendientesUsuarioHasta(usuarioId, hoy);
        if (pendientes.isEmpty()) {
            return 0;
        }

        log.info("Materializando {} reglas programadas pendientes para el usuario {}", pendientes.size(), usuarioId);
        int totalEjecutadas = 0;
        for (TransaccionProgramada regla : pendientes) {
            try {
                totalEjecutadas += self().ejecutarReglaIndividual(regla.getId(), hoy);
            } catch (Exception ex) {
                log.error("Error inesperado al ejecutar la regla programada {} del usuario {}: {}",
                        regla.getId(), usuarioId, ex.getMessage(), ex);
            }
        }
        return totalEjecutadas;
    }

    private void validarDiaDelMes(int diaEjecucion) {
        if (diaEjecucion < 1 || diaEjecucion > 31) {
            throw new FechaTransaccionInvalidaException("El día de ejecución debe estar entre 1 y 31");
        }
    }

    private boolean perteneceAUsuario(TransaccionProgramada regla, UUID usuarioId) {
        if (regla.getCuenta() == null || usuarioId == null) {
            return false;
        }
        var cuenta = regla.getCuenta();
        boolean esPropietario = cuenta.getUsuario() != null && usuarioId.equals(cuenta.getUsuario().getId());
        boolean esMiembro = cuenta.getMiembros() != null
                && cuenta.getMiembros().stream().anyMatch(m -> m != null && usuarioId.equals(m.getId()));
        return esPropietario || esMiembro;
    }

    private TransaccionProgramadaService self() {
        return selfProvider != null ? selfProvider.getIfAvailable(() -> this) : this;
    }

    private void ejecutarEnTransaccionAislada(Runnable accion) {
        PlatformTransactionManager txManager = transactionManagerProvider != null
                ? transactionManagerProvider.getIfAvailable()
                : null;
        if (txManager == null) {
            accion.run();
            return;
        }
        TransactionTemplate template = new TransactionTemplate(txManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        template.executeWithoutResult(status -> accion.run());
    }

    private TransaccionProgramadaResponseDTO toResponseDTO(TransaccionProgramada regla) {
        UUID cuentaId = regla.getCuenta() != null ? regla.getCuenta().getId() : null;
        String cuentaNombre = regla.getCuenta() != null ? regla.getCuenta().getNombre() : null;
        return toResponseDTO(regla, cuentaId, cuentaNombre);
    }

    private TransaccionProgramadaResponseDTO toResponseDTO(
            TransaccionProgramada regla,
            UUID cuentaId,
            String cuentaNombre
    ) {
        return TransaccionProgramadaResponseDTO.builder()
                .id(regla.getId())
                .concepto(regla.getConcepto())
                .importe(regla.getImporte())
                .tipo(regla.getTipo())
                .categoria(regla.getCategoria())
                .frecuencia(regla.getFrecuencia())
                .diaEjecucion(regla.getDiaEjecucion())
                .mesEjecucion(regla.getMesEjecucion())
                .proximaEjecucion(regla.getProximaEjecucion())
                .ultimaEjecucion(regla.getUltimaEjecucion())
                .activa(regla.isActiva())
                .ultimoError(regla.getUltimoError())
                .cuentaId(cuentaId)
                .cuentaNombre(cuentaNombre)
                .build();
    }
}
