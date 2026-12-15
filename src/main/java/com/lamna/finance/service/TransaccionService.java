package com.lamna.finance.service;

import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CrearTransferenciaDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TransaccionService {

    static final String CATEGORIA_TRANSFERENCIA = "TRANSFERENCIA";
    static final String PREFIJO_SALIDA_TRANSFERENCIA = "Transferencia a ";
    static final String PREFIJO_ENTRADA_TRANSFERENCIA = "Transferencia desde ";
    private static final int MAX_LONGITUD_CONCEPTO = 255;

    private final TransaccionRepository transaccionRepository;
    private final CuentaRepository cuentaRepository;
    private final TransaccionMapper transaccionMapper;
    private final CuentaService cuentaService;

    @Transactional(rollbackFor = Exception.class)
    public TransaccionResponseDTO crearTransaccion(CrearTransaccionDTO dto) {
        return crearTransaccion(dto, false);
    }

    /**
     * Movimiento importado de un extracto bancario: el banco ya lo ejecutó,
     * así que no se aplica el control de saldo insuficiente (la cuenta puede
     * partir de cero o el extracto puede no traer el saldo inicial).
     */
    @Transactional(rollbackFor = Exception.class)
    public TransaccionResponseDTO crearTransaccionImportada(CrearTransaccionDTO dto) {
        return crearTransaccion(dto, true);
    }

    private TransaccionResponseDTO crearTransaccion(CrearTransaccionDTO dto, boolean importada) {
        validarFechaNoFutura(dto.fecha());
        if (dto.tipo() == TipoTransaccion.TRANSFERENCIA) {
            throw new CuentaCompartidaException("Usa el flujo de transferencias entre cuentas para mover saldo");
        }

        log.info("Registrando transacción '{}' ({} - {}) en la cuenta {}",
                dto.concepto(), dto.tipo(), dto.importe(), dto.cuentaId());

        Cuenta cuenta = cuentaRepository.findByIdForUpdate(dto.cuentaId())
                .orElseThrow(() -> new CuentaNoEncontradaException(dto.cuentaId()));

        BigDecimal saldoActual = saldoSeguro(cuenta);

        if (!importada && dto.tipo() == TipoTransaccion.GASTO && saldoActual.compareTo(dto.importe()) < 0) {
            log.warn("Intento de gasto ({}) superior al saldo disponible ({}) en la cuenta {}",
                    dto.importe(), saldoActual, cuenta.getId());
            throw new SaldoInsuficienteException(cuenta.getId(), saldoActual, dto.importe());
        }

        BigDecimal nuevoSaldo = aplicarEfecto(saldoActual, dto.tipo(), dto.importe());

        cuenta.setSaldo(nuevoSaldo);
        cuentaRepository.save(cuenta);

        Transaccion transaccion = transaccionMapper.toEntity(dto, cuenta);
        Transaccion transaccionGuardada = transaccionRepository.save(transaccion);

        log.info("Transacción {} creada correctamente. Nuevo saldo de la cuenta {}: {}",
                transaccionGuardada.getId(), cuenta.getId(), nuevoSaldo);

        return transaccionMapper.toResponseDTO(transaccionGuardada);
    }

    @Transactional(rollbackFor = Exception.class)
    public List<TransaccionResponseDTO> crearTransferencia(UUID usuarioId, CrearTransferenciaDTO dto) {
        if (dto.cuentaOrigenId().equals(dto.cuentaDestinoId())) {
            throw new CuentaCompartidaException("La cuenta de origen y destino deben ser distintas");
        }
        validarFechaNoFutura(dto.fecha());

        if (!cuentaService.usuarioTieneAcceso(dto.cuentaOrigenId(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó transferir desde la cuenta ajena {}",
                    usuarioId, dto.cuentaOrigenId());
            throw new CuentaNoEncontradaException(dto.cuentaOrigenId());
        }
        if (!cuentaService.usuarioTieneAcceso(dto.cuentaDestinoId(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó transferir hacia la cuenta ajena {}",
                    usuarioId, dto.cuentaDestinoId());
            throw new CuentaNoEncontradaException(dto.cuentaDestinoId());
        }

        log.info("Iniciando transferencia de {} desde cuenta {} hacia cuenta {} por usuario {}",
                dto.importe(), dto.cuentaOrigenId(), dto.cuentaDestinoId(), usuarioId);

        // Bloqueo en orden determinista de UUID para prevenir deadlocks en MySQL
        UUID primeroId = dto.cuentaOrigenId().compareTo(dto.cuentaDestinoId()) < 0
                ? dto.cuentaOrigenId()
                : dto.cuentaDestinoId();
        UUID segundoId = primeroId.equals(dto.cuentaOrigenId())
                ? dto.cuentaDestinoId()
                : dto.cuentaOrigenId();

        Cuenta primera = cuentaRepository.findByIdForUpdate(primeroId)
                .orElseThrow(() -> new CuentaNoEncontradaException(primeroId));
        Cuenta segunda = cuentaRepository.findByIdForUpdate(segundoId)
                .orElseThrow(() -> new CuentaNoEncontradaException(segundoId));

        Cuenta cuentaOrigen = primeroId.equals(dto.cuentaOrigenId()) ? primera : segunda;
        Cuenta cuentaDestino = primeroId.equals(dto.cuentaDestinoId()) ? primera : segunda;

        BigDecimal saldoOrigen = saldoSeguro(cuentaOrigen);
        if (saldoOrigen.compareTo(dto.importe()) < 0) {
            log.warn("Saldo insuficiente en cuenta origen {} ({}) para transferir {}",
                    cuentaOrigen.getId(), saldoOrigen, dto.importe());
            throw new SaldoInsuficienteException(cuentaOrigen.getId(), saldoOrigen, dto.importe());
        }

        BigDecimal saldoDestino = saldoSeguro(cuentaDestino);
        cuentaOrigen.setSaldo(saldoOrigen.subtract(dto.importe()));
        cuentaDestino.setSaldo(saldoDestino.add(dto.importe()));
        cuentaRepository.save(cuentaOrigen);
        cuentaRepository.save(cuentaDestino);

        UUID grupoId = UUID.randomUUID();
        LocalDateTime fechaTx = dto.fecha() != null
                ? dto.fecha().atTime(LocalTime.now())
                : LocalDateTime.now();

        String nota = StringUtils.hasText(dto.concepto()) ? dto.concepto().trim() : null;
        String conceptoSalida = construirConceptoTransferencia(PREFIJO_SALIDA_TRANSFERENCIA, cuentaDestino.getNombre(), nota);
        String conceptoEntrada = construirConceptoTransferencia(PREFIJO_ENTRADA_TRANSFERENCIA, cuentaOrigen.getNombre(), nota);

        Transaccion salida = Transaccion.builder()
                .concepto(conceptoSalida)
                .importe(dto.importe())
                .tipo(TipoTransaccion.TRANSFERENCIA)
                .categoria(CATEGORIA_TRANSFERENCIA)
                .transferenciaGrupoId(grupoId)
                .fecha(fechaTx)
                .cuenta(cuentaOrigen)
                .build();

        Transaccion entrada = Transaccion.builder()
                .concepto(conceptoEntrada)
                .importe(dto.importe())
                .tipo(TipoTransaccion.TRANSFERENCIA)
                .categoria(CATEGORIA_TRANSFERENCIA)
                .transferenciaGrupoId(grupoId)
                .fecha(fechaTx)
                .cuenta(cuentaDestino)
                .build();

        Transaccion salidaGuardada = transaccionRepository.save(salida);
        Transaccion entradaGuardada = transaccionRepository.save(entrada);

        log.info("Transferencia grupo {} completada: origen {} (saldo={}) -> destino {} (saldo={})",
                grupoId, cuentaOrigen.getId(), cuentaOrigen.getSaldo(), cuentaDestino.getId(), cuentaDestino.getSaldo());

        return List.of(
                transaccionMapper.toResponseDTO(salidaGuardada),
                transaccionMapper.toResponseDTO(entradaGuardada)
        );
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarTransaccion(UUID transaccionId) {
        log.info("Eliminando transacción con ID: {}", transaccionId);

        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new TransaccionNoEncontradaException(transaccionId));

        UUID cuentaId = transaccion.getCuenta().getId();
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        BigDecimal saldoActual = saldoSeguro(cuenta);

        if (transaccion.getTipo() == TipoTransaccion.INGRESO && saldoActual.compareTo(transaccion.getImporte()) < 0) {
            log.warn("No se puede revertir el ingreso ({}) porque dejaría en negativo el saldo ({}) de la cuenta {}",
                    transaccion.getImporte(), saldoActual, cuentaId);
            throw new SaldoInsuficienteException(cuentaId, saldoActual, transaccion.getImporte());
        }

        BigDecimal nuevoSaldo = revertirEfecto(saldoActual, transaccion.getTipo(), transaccion.getImporte());

        cuenta.setSaldo(nuevoSaldo);
        cuentaRepository.save(cuenta);
        transaccionRepository.delete(transaccion);

        log.info("Transacción {} eliminada. Saldo revertido en cuenta {}: {}",
                transaccionId, cuentaId, nuevoSaldo);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarTransaccionDeUsuario(UUID transaccionId, UUID usuarioId) {
        log.info("Solicitada eliminación de transacción {} por el usuario {}", transaccionId, usuarioId);

        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new TransaccionNoEncontradaException(transaccionId));

        if (transaccion.getTransferenciaGrupoId() != null) {
            eliminarTransferenciaDeUsuario(transaccion, usuarioId);
            return;
        }

        UUID cuentaId = transaccion.getCuenta().getId();
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        if (!perteneceAUsuario(cuenta, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó eliminar la transacción {} de otro propietario",
                    usuarioId, transaccionId);
            throw new TransaccionNoEncontradaException(transaccionId);
        }

        BigDecimal saldoActual = saldoSeguro(cuenta);
        BigDecimal nuevoSaldo = revertirEfecto(saldoActual, transaccion.getTipo(), transaccion.getImporte());

        if (nuevoSaldo.compareTo(BigDecimal.ZERO) < 0) {
            log.warn("No se puede revertir el ingreso ({}) porque dejaría en negativo el saldo ({}) de la cuenta {}",
                    transaccion.getImporte(), saldoActual, cuentaId);
            throw new SaldoInsuficienteException(cuentaId, saldoActual, transaccion.getImporte());
        }

        cuenta.setSaldo(nuevoSaldo);
        cuentaRepository.save(cuenta);
        transaccionRepository.delete(transaccion);

        log.info("Transacción {} eliminada por el usuario {}. Nuevo saldo en cuenta {}: {}",
                transaccionId, usuarioId, cuentaId, nuevoSaldo);
    }

    private void eliminarTransferenciaDeUsuario(Transaccion transaccionSolicitada, UUID usuarioId) {
        UUID grupoId = transaccionSolicitada.getTransferenciaGrupoId();
        List<Transaccion> patas = transaccionRepository.findByTransferenciaGrupoId(grupoId);

        if (patas.size() != 2) {
            log.warn("Transferencia {} incompleta ({} patas); se elimina únicamente el registro solicitado",
                    grupoId, patas.size());
            UUID cuentaId = transaccionSolicitada.getCuenta().getId();
            Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                    .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));
            if (!perteneceAUsuario(cuenta, usuarioId)) {
                throw new TransaccionNoEncontradaException(transaccionSolicitada.getId());
            }
            transaccionRepository.deleteAll(patas.isEmpty() ? List.of(transaccionSolicitada) : patas);
            return;
        }

        Transaccion pataOrigen = patas.stream()
                .filter(TransaccionService::esPataSalidaTransferencia)
                .findFirst()
                .orElse(patas.get(0));
        Transaccion pataDestino = patas.stream()
                .filter(t -> !t.equals(pataOrigen))
                .findFirst()
                .orElse(patas.get(1));

        UUID origenId = pataOrigen.getCuenta().getId();
        UUID destinoId = pataDestino.getCuenta().getId();

        // Bloqueo determinista de ambas cuentas por orden de UUID
        UUID primeroId = origenId.compareTo(destinoId) < 0 ? origenId : destinoId;
        UUID segundoId = primeroId.equals(origenId) ? destinoId : origenId;

        Cuenta primera = cuentaRepository.findByIdForUpdate(primeroId)
                .orElseThrow(() -> new CuentaNoEncontradaException(primeroId));
        Cuenta segunda = cuentaRepository.findByIdForUpdate(segundoId)
                .orElseThrow(() -> new CuentaNoEncontradaException(segundoId));

        Cuenta cuentaOrigen = primeroId.equals(origenId) ? primera : segunda;
        Cuenta cuentaDestino = primeroId.equals(destinoId) ? primera : segunda;

        if (!perteneceAUsuario(cuentaOrigen, usuarioId) || !perteneceAUsuario(cuentaDestino, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó eliminar la transferencia {} sin acceso a ambas cuentas",
                    usuarioId, grupoId);
            throw new TransaccionNoEncontradaException(transaccionSolicitada.getId());
        }

        BigDecimal importe = pataOrigen.getImporte();
        BigDecimal saldoDestino = saldoSeguro(cuentaDestino);
        if (saldoDestino.compareTo(importe) < 0) {
            log.warn("No se puede revertir la transferencia {}: saldo insuficiente en destino {} ({} < {})",
                    grupoId, cuentaDestino.getId(), saldoDestino, importe);
            throw new SaldoInsuficienteException(cuentaDestino.getId(), saldoDestino, importe);
        }

        BigDecimal saldoOrigen = saldoSeguro(cuentaOrigen);
        cuentaOrigen.setSaldo(saldoOrigen.add(importe));
        cuentaDestino.setSaldo(saldoDestino.subtract(importe));

        cuentaRepository.save(cuentaOrigen);
        cuentaRepository.save(cuentaDestino);
        transaccionRepository.deleteAll(patas);

        log.info("Transferencia grupo {} revertida y eliminada por usuario {}. Saldos: origen={}, destino={}",
                grupoId, usuarioId, cuentaOrigen.getSaldo(), cuentaDestino.getSaldo());
    }

    @Transactional(rollbackFor = Exception.class)
    public TransaccionResponseDTO actualizarTransaccionDeUsuario(
            UUID transaccionId,
            UUID usuarioId,
            CrearTransaccionDTO dto
    ) {
        validarFechaNoFutura(dto.fecha());
        if (dto.tipo() == TipoTransaccion.TRANSFERENCIA) {
            throw new CuentaCompartidaException("Las transferencias entre cuentas deben crearse desde el diálogo de transferencias");
        }

        log.info("Solicitada actualización de transacción {} por el usuario {} (cuentaDestino={}, tipo={}, importe={})",
                transaccionId, usuarioId, dto.cuentaId(), dto.tipo(), dto.importe());

        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new TransaccionNoEncontradaException(transaccionId));

        if (transaccion.getTipo() == TipoTransaccion.TRANSFERENCIA || transaccion.getTransferenciaGrupoId() != null) {
            throw new CuentaCompartidaException("Las transferencias entre cuentas no se pueden editar; elimínala y créala de nuevo");
        }

        UUID cuentaAnteriorId = transaccion.getCuenta().getId();
        UUID cuentaDestinoId = dto.cuentaId();

        if (cuentaAnteriorId.equals(cuentaDestinoId)) {
            Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaAnteriorId)
                    .orElseThrow(() -> new CuentaNoEncontradaException(cuentaAnteriorId));

            if (!perteneceAUsuario(cuenta, usuarioId)) {
                log.warn("Acceso denegado (IDOR): el usuario {} intentó editar la transacción {} de otro propietario",
                        usuarioId, transaccionId);
                throw new TransaccionNoEncontradaException(transaccionId);
            }

            BigDecimal saldoActual = saldoSeguro(cuenta);
            BigDecimal saldoSinAnterior = revertirEfecto(saldoActual, transaccion.getTipo(), transaccion.getImporte());
            BigDecimal nuevoSaldo = aplicarEfecto(saldoSinAnterior, dto.tipo(), dto.importe());

            if (nuevoSaldo.compareTo(BigDecimal.ZERO) < 0) {
                BigDecimal impactoRequerido = saldoActual.subtract(nuevoSaldo);
                log.warn("Edición rechazada por saldo insuficiente en cuenta {}: saldoActual={}, nuevoSaldo={}",
                        cuenta.getId(), saldoActual, nuevoSaldo);
                throw new SaldoInsuficienteException(cuenta.getId(), saldoActual, impactoRequerido);
            }

            cuenta.setSaldo(nuevoSaldo);
            cuentaRepository.save(cuenta);
        } else {
            // Bloqueo en orden determinista de UUID para prevenir deadlocks en MySQL
            UUID primeroId = cuentaAnteriorId.compareTo(cuentaDestinoId) < 0 ? cuentaAnteriorId : cuentaDestinoId;
            UUID segundoId = primeroId.equals(cuentaAnteriorId) ? cuentaDestinoId : cuentaAnteriorId;

            Cuenta primera = cuentaRepository.findByIdForUpdate(primeroId)
                    .orElseThrow(() -> new CuentaNoEncontradaException(primeroId));
            Cuenta segunda = cuentaRepository.findByIdForUpdate(segundoId)
                    .orElseThrow(() -> new CuentaNoEncontradaException(segundoId));

            Cuenta cuentaOrigen = primeroId.equals(cuentaAnteriorId) ? primera : segunda;
            Cuenta cuentaDestino = primeroId.equals(cuentaDestinoId) ? primera : segunda;

            if (!perteneceAUsuario(cuentaOrigen, usuarioId)) {
                log.warn("Acceso denegado (IDOR): el usuario {} intentó editar la transacción {} de una cuenta ajena",
                        usuarioId, transaccionId);
                throw new TransaccionNoEncontradaException(transaccionId);
            }

            if (!perteneceAUsuario(cuentaDestino, usuarioId)) {
                log.warn("Acceso denegado (IDOR): el usuario {} intentó mover la transacción {} a una cuenta ajena {}",
                        usuarioId, transaccionId, cuentaDestinoId);
                throw new CuentaNoEncontradaException(cuentaDestinoId);
            }

            BigDecimal saldoOrigenActual = saldoSeguro(cuentaOrigen);
            BigDecimal nuevoSaldoOrigen = revertirEfecto(saldoOrigenActual, transaccion.getTipo(), transaccion.getImporte());
            if (nuevoSaldoOrigen.compareTo(BigDecimal.ZERO) < 0) {
                log.warn("No se puede mover la transacción {} desde cuenta {}: revertir dejaría saldo negativo ({})",
                        transaccionId, cuentaOrigen.getId(), nuevoSaldoOrigen);
                throw new SaldoInsuficienteException(cuentaOrigen.getId(), saldoOrigenActual, transaccion.getImporte());
            }

            BigDecimal saldoDestinoActual = saldoSeguro(cuentaDestino);
            BigDecimal nuevoSaldoDestino = aplicarEfecto(saldoDestinoActual, dto.tipo(), dto.importe());
            if (nuevoSaldoDestino.compareTo(BigDecimal.ZERO) < 0) {
                log.warn("No se puede mover la transacción {} a cuenta {}: saldo insuficiente ({} < {})",
                        transaccionId, cuentaDestino.getId(), saldoDestinoActual, dto.importe());
                throw new SaldoInsuficienteException(cuentaDestino.getId(), saldoDestinoActual, dto.importe());
            }

            cuentaOrigen.setSaldo(nuevoSaldoOrigen);
            cuentaDestino.setSaldo(nuevoSaldoDestino);
            cuentaRepository.save(cuentaOrigen);
            cuentaRepository.save(cuentaDestino);
            transaccion.setCuenta(cuentaDestino);
        }

        transaccion.setConcepto(dto.concepto());
        transaccion.setImporte(dto.importe());
        transaccion.setTipo(dto.tipo());
        transaccion.setCategoria(TransaccionMapper.normalizarCategoria(dto.categoria()));
        if (dto.fecha() != null) {
            LocalTime horaOriginal = transaccion.getFecha() != null
                    ? transaccion.getFecha().toLocalTime()
                    : LocalTime.now();
            transaccion.setFecha(dto.fecha().atTime(horaOriginal));
        }

        Transaccion actualizada = transaccionRepository.save(transaccion);
        log.info("Transacción {} actualizada correctamente por el usuario {}", transaccionId, usuarioId);

        return transaccionMapper.toResponseDTO(actualizada);
    }

    public List<TransaccionResponseDTO> listarPorCuenta(UUID cuentaId) {
        log.debug("Listando transacciones de la cuenta {} ordenadas por fecha descendente", cuentaId);
        return transaccionRepository.findByCuentaIdOrderByFechaDesc(cuentaId).stream()
                .map(transaccionMapper::toResponseDTO)
                .toList();
    }

    public List<TransaccionResponseDTO> listarRecientesPorUsuario(UUID usuarioId, Pageable pageable) {
        log.debug("Listando transacciones recientes del usuario {} (página={}, tamaño={})",
                usuarioId, pageable.getPageNumber(), pageable.getPageSize());
        return transaccionRepository.findRecientesByUsuarioId(usuarioId, pageable).stream()
                .map(transaccionMapper::toResponseDTO)
                .toList();
    }

    public TransaccionResponseDTO obtenerPorId(UUID transaccionId) {
        log.debug("Buscando transacción por ID: {}", transaccionId);
        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new TransaccionNoEncontradaException(transaccionId));
        return transaccionMapper.toResponseDTO(transaccion);
    }

    private static boolean esPataSalidaTransferencia(Transaccion tx) {
        return tx.getConcepto() != null && tx.getConcepto().startsWith(PREFIJO_SALIDA_TRANSFERENCIA);
    }

    private static String construirConceptoTransferencia(String prefijo, String nombreCuentaContraparte, String nota) {
        String base = prefijo + (nombreCuentaContraparte != null ? nombreCuentaContraparte : "cuenta");
        String completo = nota != null ? base + " · " + nota : base;
        return completo.length() > MAX_LONGITUD_CONCEPTO
                ? completo.substring(0, MAX_LONGITUD_CONCEPTO)
                : completo;
    }

    private void validarFechaNoFutura(LocalDate fecha) {
        if (fecha != null && fecha.isAfter(LocalDate.now())) {
            log.warn("Intento de registrar o editar transacción con fecha futura: {}", fecha);
            throw new FechaTransaccionInvalidaException(fecha);
        }
    }

    private BigDecimal saldoSeguro(Cuenta cuenta) {
        return cuenta.getSaldo() != null ? cuenta.getSaldo() : BigDecimal.ZERO;
    }

    private boolean perteneceAUsuario(Cuenta cuenta, UUID usuarioId) {
        if (cuenta == null || usuarioId == null) {
            return false;
        }
        boolean esPropietario = cuenta.getUsuario() != null && usuarioId.equals(cuenta.getUsuario().getId());
        boolean esMiembro = cuenta.getMiembros() != null
                && cuenta.getMiembros().stream().anyMatch(m -> m != null && usuarioId.equals(m.getId()));
        return esPropietario || esMiembro;
    }

    private BigDecimal aplicarEfecto(BigDecimal saldo, TipoTransaccion tipo, BigDecimal importe) {
        return tipo == TipoTransaccion.INGRESO
                ? saldo.add(importe)
                : saldo.subtract(importe);
    }

    private BigDecimal revertirEfecto(BigDecimal saldo, TipoTransaccion tipo, BigDecimal importe) {
        return tipo == TipoTransaccion.INGRESO
                ? saldo.subtract(importe)
                : saldo.add(importe);
    }
}
