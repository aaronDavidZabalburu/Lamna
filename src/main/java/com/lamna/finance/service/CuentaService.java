package com.lamna.finance.service;

import com.lamna.finance.bank.BankCatalog;
import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CuentaService {

    static final String PREFIJO_CODIGO = "LMN-";
    static final String ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int LONGITUD_SUFIJO_CODIGO = 6;
    private static final int MAX_INTENTOS_CODIGO = 20;
    private static final SecureRandom RANDOM = new SecureRandom();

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
        if (cuenta.getTipo() == TipoCuenta.CONJUNTA) {
            cuenta.setCodigoInvitacion(generarCodigoInvitacionUnico());
        } else {
            cuenta.setCodigoInvitacion(null);
        }
        Cuenta cuentaGuardada = cuentaRepository.save(cuenta);

        log.info("Cuenta creada correctamente con ID: {} (codigo={})", cuentaGuardada.getId(),
                cuentaGuardada.getCodigoInvitacion());
        return cuentaMapper.toResponseDTO(cuentaGuardada, usuarioId);
    }

    public List<CuentaResponseDTO> listarCuentasPorUsuario(UUID usuarioId) {
        log.debug("Listando cuentas accesibles del usuario: {}", usuarioId);
        return cuentaRepository.findAllAccesiblesByUsuarioId(usuarioId).stream()
                .map(c -> cuentaMapper.toResponseDTO(c, usuarioId))
                .toList();
    }

    public boolean usuarioTieneAcceso(UUID cuentaId, UUID usuarioId) {
        if (cuentaId == null || usuarioId == null) {
            return false;
        }
        return cuentaRepository.tieneAccesoUsuario(cuentaId, usuarioId);
    }

    @Transactional(rollbackFor = Exception.class)
    public CuentaResponseDTO unirseACuentaPorCodigo(String codigoRaw, UUID usuarioId) {
        String codigo = normalizarCodigo(codigoRaw);
        log.info("Usuario {} solicita unirse a la cuenta conjunta con código {}", usuarioId, codigo);

        if (codigo.isEmpty()) {
            throw new CuentaCompartidaException("El código de invitación no puede estar vacío");
        }

        Cuenta cuenta = cuentaRepository.findByCodigoInvitacion(codigo)
                .orElseThrow(() -> new CuentaCompartidaException("Código de invitación no válido: " + codigo));

        if (cuenta.getTipo() != TipoCuenta.CONJUNTA) {
            throw new CuentaCompartidaException("La cuenta asociada a este código no es conjunta");
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNoEncontradoException(usuarioId));

        if (esPropietario(cuenta, usuarioId) || esMiembro(cuenta, usuarioId)) {
            throw new CuentaCompartidaException("Ya formas parte de la cuenta conjunta '" + cuenta.getNombre() + "'");
        }

        if (cuenta.getMiembros() == null) {
            cuenta.setMiembros(new HashSet<>());
        }
        cuenta.getMiembros().add(usuario);
        Cuenta guardada = cuentaRepository.save(cuenta);

        log.info("Usuario {} unido correctamente a la cuenta conjunta {}", usuarioId, guardada.getId());
        return cuentaMapper.toResponseDTO(guardada, usuarioId);
    }

    @Transactional(rollbackFor = Exception.class)
    public void salirDeCuentaConjunta(UUID cuentaId, UUID usuarioId) {
        log.info("Usuario {} solicita salir de la cuenta conjunta {}", usuarioId, cuentaId);
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        if (esPropietario(cuenta, usuarioId)) {
            throw new CuentaCompartidaException(
                    "El creador de la cuenta no puede abandonarla; debe eliminarla si desea cerrarla");
        }

        if (!esMiembro(cuenta, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó salir de la cuenta {} sin ser miembro",
                    usuarioId, cuentaId);
            throw new CuentaNoEncontradaException(cuentaId);
        }

        cuenta.getMiembros().removeIf(m -> m != null && usuarioId.equals(m.getId()));
        cuentaRepository.save(cuenta);
        log.info("Usuario {} desvinculado de la cuenta conjunta {}", usuarioId, cuentaId);
    }

    private static boolean esPropietario(Cuenta cuenta, UUID usuarioId) {
        return cuenta.getUsuario() != null && usuarioId != null && usuarioId.equals(cuenta.getUsuario().getId());
    }

    private static boolean esMiembro(Cuenta cuenta, UUID usuarioId) {
        return usuarioId != null && cuenta.getMiembros() != null
                && cuenta.getMiembros().stream().anyMatch(m -> m != null && usuarioId.equals(m.getId()));
    }

    private static String normalizarCodigo(String codigoRaw) {
        if (codigoRaw == null) {
            return "";
        }
        String limpio = codigoRaw.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
        if (!limpio.isEmpty() && !limpio.startsWith(PREFIJO_CODIGO)) {
            limpio = limpio.startsWith("LMN") ? PREFIJO_CODIGO + limpio.substring(3) : PREFIJO_CODIGO + limpio;
        }
        return limpio;
    }

    String generarCodigoInvitacionUnico() {
        for (int intento = 0; intento < MAX_INTENTOS_CODIGO; intento++) {
            StringBuilder sb = new StringBuilder(PREFIJO_CODIGO);
            for (int i = 0; i < LONGITUD_SUFIJO_CODIGO; i++) {
                sb.append(ALFABETO_CODIGO.charAt(RANDOM.nextInt(ALFABETO_CODIGO.length())));
            }
            String candidato = sb.toString();
            if (!cuentaRepository.existsByCodigoInvitacion(candidato)) {
                return candidato;
            }
            log.debug("Colisión de código de invitación {}, reintentando", candidato);
        }
        throw new CuentaCompartidaException("No se pudo generar un código de invitación único");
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

    public CuentaResponseDTO obtenerCuentaDeUsuario(UUID cuentaId, UUID usuarioId) {
        log.debug("Buscando cuenta {} para el usuario {}", cuentaId, usuarioId);
        Cuenta cuenta = cuentaRepository.findById(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        if (!esPropietario(cuenta, usuarioId) && !esMiembro(cuenta, usuarioId)) {
            log.warn("Acceso denegado (IDOR): el usuario {} intentó consultar la cuenta {}", usuarioId, cuentaId);
            throw new CuentaNoEncontradaException(cuentaId);
        }

        return cuentaMapper.toResponseDTO(cuenta, usuarioId);
    }

    @Transactional(rollbackFor = Exception.class)
    public CuentaResponseDTO actualizarCuentaDeUsuario(
            UUID cuentaId,
            UUID usuarioId,
            String nombre,
            TipoCuenta tipo,
            BigDecimal saldo,
            String bankCode
    ) {
        log.info("Solicitada actualización de cuenta {} por el usuario {}", cuentaId, usuarioId);
        Cuenta cuenta = cuentaRepository.findByIdForUpdate(cuentaId)
                .orElseThrow(() -> new CuentaNoEncontradaException(cuentaId));

        if (!esPropietario(cuenta, usuarioId)) {
            if (esMiembro(cuenta, usuarioId)) {
                log.warn("Acceso denegado: el miembro {} intentó modificar la cuenta conjunta {}", usuarioId, cuentaId);
                throw new AccessDeniedException("Solo el propietario de la cuenta puede modificarla");
            }
            log.warn("Acceso denegado (IDOR): el usuario {} intentó modificar la cuenta {} de otro propietario",
                    usuarioId, cuentaId);
            throw new CuentaNoEncontradaException(cuentaId);
        }

        String normalizedBankCode = BankCatalog.normalizeAndValidate(bankCode);

        if (tipo == TipoCuenta.PERSONAL
                && cuenta.getMiembros() != null
                && !cuenta.getMiembros().isEmpty()) {
            throw new CuentaCompartidaException(
                    "No se puede cambiar a cuenta personal mientras haya otros miembros unidos");
        }

        cuenta.setNombre(nombre.trim());
        cuenta.setTipo(tipo);
        cuenta.setBankCode(normalizedBankCode);
        if (saldo != null) {
            cuenta.setSaldo(saldo);
        }

        if (tipo == TipoCuenta.CONJUNTA) {
            if (cuenta.getCodigoInvitacion() == null || cuenta.getCodigoInvitacion().isBlank()) {
                cuenta.setCodigoInvitacion(generarCodigoInvitacionUnico());
            }
        } else {
            cuenta.setCodigoInvitacion(null);
        }

        Cuenta guardada = cuentaRepository.save(cuenta);
        log.info("Cuenta {} actualizada correctamente por el usuario {} (bankCode={})",
                cuentaId, usuarioId, guardada.getBankCode());
        return cuentaMapper.toResponseDTO(guardada, usuarioId);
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
