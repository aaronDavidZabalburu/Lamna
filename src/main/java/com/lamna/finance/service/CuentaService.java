package com.lamna.finance.service;

import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CuentaService {

    private final CuentaRepository cuentaRepository;
    private final UsuarioRepository usuarioRepository;
    private final CuentaMapper cuentaMapper;

    @Transactional(rollbackFor = Exception.class)
    public CuentaResponseDTO crearCuenta(CrearCuentaDTO dto) {
        return crearCuenta(dto, dto.usuarioId());
    }

    @Transactional(rollbackFor = Exception.class)
    public CuentaResponseDTO crearCuenta(CrearCuentaDTO dto, UUID usuarioId) {
        log.info("Creando nueva cuenta '{}' de tipo {} para el usuario {}", dto.nombre(), dto.tipo(), usuarioId);

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNoEncontradoException(usuarioId));

        Cuenta cuenta = cuentaMapper.toEntity(dto, usuario);
        Cuenta cuentaGuardada = cuentaRepository.save(cuenta);

        log.info("Cuenta creada correctamente con ID: {}", cuentaGuardada.getId());
        return cuentaMapper.toResponseDTO(cuentaGuardada);
    }

    public List<CuentaResponseDTO> listarCuentasPorUsuario(UUID usuarioId) {
        log.debug("Listando cuentas del usuario: {}", usuarioId);
        return cuentaRepository.findByUsuarioId(usuarioId).stream()
                .map(cuentaMapper::toResponseDTO)
                .toList();
    }

    public List<CuentaResponseDTO> listarCuentasPorEmail(String email) {
        log.debug("Listando cuentas del usuario con email: {}", email);
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new UsuarioNoEncontradoException("Usuario no encontrado con email: " + email));
        return listarCuentasPorUsuario(usuario.getId());
    }

    public List<CuentaResponseDTO> listarTodas() {
        log.debug("Listando todas las cuentas registradas");
        return cuentaRepository.findAll().stream()
                .map(cuentaMapper::toResponseDTO)
                .toList();
    }

    public CuentaResponseDTO obtenerPorId(UUID cuentaId) {
        log.debug("Buscando cuenta por ID: {}", cuentaId);
        Cuenta cuenta = cuentaRepository.findById(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));
        return cuentaMapper.toResponseDTO(cuenta);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarCuenta(UUID cuentaId) {
        log.info("Eliminando cuenta con ID: {}", cuentaId);
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));
        cuentaRepository.delete(cuenta);
        log.info("Cuenta eliminada correctamente: {}", cuentaId);
    }

    @Transactional(rollbackFor = Exception.class)
    public void eliminarCuentaDeUsuario(UUID cuentaId, UUID usuarioId) {
        log.info("Solicitada eliminación de cuenta {} por el usuario {}", cuentaId, usuarioId);
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        if (cuenta.getUsuario() == null || !cuenta.getUsuario().getId().equals(usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó eliminar la cuenta {} de otro propietario",
                    usuarioId, cuentaId);
            throw new CuentaNoEncontradaException(cuentaId);
        }

        cuentaRepository.delete(cuenta);
        log.info("Cuenta {} eliminada correctamente por su propietario {}", cuentaId, usuarioId);
    }
}
