package com.lamna.finance.service;

import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TransaccionService {

    private final TransaccionRepository transaccionRepository;
    private final CuentaRepository cuentaRepository;
    private final TransaccionMapper transaccionMapper;

    @Transactional(rollbackFor = Exception.class)
    public TransaccionResponseDTO crearTransaccion(CrearTransaccionDTO dto) {
        log.info("Registrando transacción '{}' ({} - {}) en la cuenta {}",
                dto.concepto(), dto.tipo(), dto.importe(), dto.cuentaId());

        Cuenta cuenta = cuentaRepository.findByIdForUpdate(dto.cuentaId())
                .orElseThrow(() -> new EntityNotFoundException("Cuenta no encontrada con ID: " + dto.cuentaId()));

        BigDecimal saldoActual = cuenta.getSaldo() != null ? cuenta.getSaldo() : BigDecimal.ZERO;
        BigDecimal nuevoSaldo = dto.tipo() == TipoTransaccion.INGRESO
                ? saldoActual.add(dto.importe())
                : saldoActual.subtract(dto.importe());

        cuenta.setSaldo(nuevoSaldo);
        cuentaRepository.save(cuenta);

        Transaccion transaccion = transaccionMapper.toEntity(dto, cuenta);
        Transaccion transaccionGuardada = transaccionRepository.save(transaccion);

        log.info("Transacción {} creada correctamente. Nuevo saldo de la cuenta {}: {}",
                transaccionGuardada.getId(), cuenta.getId(), nuevoSaldo);

        return transaccionMapper.toResponseDTO(transaccionGuardada);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarTransaccion(UUID transaccionId) {
        log.info("Eliminando transacción con ID: {}", transaccionId);

        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new EntityNotFoundException("Transacción no encontrada con ID: " + transaccionId));

        UUID cuentaId = transaccion.getCuenta().getId();
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new EntityNotFoundException("Cuenta no encontrada con ID: " + cuentaId));

        BigDecimal saldoActual = cuenta.getSaldo() != null ? cuenta.getSaldo() : BigDecimal.ZERO;
        BigDecimal nuevoSaldo = transaccion.getTipo() == TipoTransaccion.INGRESO
                ? saldoActual.subtract(transaccion.getImporte())
                : saldoActual.add(transaccion.getImporte());

        cuenta.setSaldo(nuevoSaldo);
        cuentaRepository.save(cuenta);
        transaccionRepository.delete(transaccion);

        log.info("Transacción {} eliminada. Saldo revertido en cuenta {}: {}",
                transaccionId, cuentaId, nuevoSaldo);
    }

    public List<TransaccionResponseDTO> listarPorCuenta(UUID cuentaId) {
        log.debug("Listando transacciones de la cuenta {} ordenadas por fecha descendente", cuentaId);
        return transaccionRepository.findByCuentaIdOrderByFechaDesc(cuentaId).stream()
                .map(transaccionMapper::toResponseDTO)
                .toList();
    }

    public TransaccionResponseDTO obtenerPorId(UUID transaccionId) {
        log.debug("Buscando transacción por ID: {}", transaccionId);
        Transaccion transaccion = transaccionRepository.findById(transaccionId)
                .orElseThrow(() -> new EntityNotFoundException("Transacción no encontrada con ID: " + transaccionId));
        return transaccionMapper.toResponseDTO(transaccion);
    }
}
