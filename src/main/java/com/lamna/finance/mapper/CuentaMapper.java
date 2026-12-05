package com.lamna.finance.mapper;

import com.lamna.finance.bank.BankCatalog;
import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Usuario;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class CuentaMapper {

    public Cuenta toEntity(CrearCuentaDTO dto, Usuario usuario) {
        log.debug("Mapeando CrearCuentaDTO a entidad Cuenta: {}", dto.nombre());
        return Cuenta.builder()
                .nombre(dto.nombre())
                .tipo(dto.tipo())
                .saldo(dto.saldo() != null ? dto.saldo() : BigDecimal.ZERO)
                .bankCode(BankCatalog.normalizeAndValidate(dto.bankCode()))
                .usuario(usuario)
                .build();
    }

    public CuentaResponseDTO toResponseDTO(Cuenta cuenta) {
        UUID propietarioId = cuenta.getUsuario() != null ? cuenta.getUsuario().getId() : null;
        return toResponseDTO(cuenta, propietarioId);
    }

    public CuentaResponseDTO toResponseDTO(Cuenta cuenta, UUID usuarioActualId) {
        log.debug("Mapeando entidad Cuenta a CuentaResponseDTO: {} (usuarioActual={})", cuenta.getId(), usuarioActualId);
        UUID propietarioId = cuenta.getUsuario() != null ? cuenta.getUsuario().getId() : null;
        String propietarioNombre = cuenta.getUsuario() != null ? cuenta.getUsuario().getNombre() : null;
        boolean esPropietario = propietarioId != null && propietarioId.equals(usuarioActualId);

        Set<String> nombresParticipantes = new LinkedHashSet<>();
        if (propietarioNombre != null && !propietarioNombre.isBlank()) {
            nombresParticipantes.add(propietarioNombre);
        }
        if (cuenta.getMiembros() != null) {
            cuenta.getMiembros().stream()
                    .filter(m -> m != null && m.getNombre() != null && !m.getNombre().isBlank())
                    .filter(m -> propietarioId == null || !propietarioId.equals(m.getId()))
                    .map(Usuario::getNombre)
                    .sorted(String.CASE_INSENSITIVE_ORDER)
                    .forEach(nombresParticipantes::add);
        }

        return CuentaResponseDTO.builder()
                .id(cuenta.getId())
                .nombre(cuenta.getNombre())
                .tipo(cuenta.getTipo())
                .saldo(cuenta.getSaldo())
                .bankCode(cuenta.getBankCode())
                .usuarioId(propietarioId)
                .usuarioNombre(propietarioNombre)
                .codigoInvitacion(cuenta.getCodigoInvitacion())
                .esPropietario(esPropietario)
                .participantes(List.copyOf(new ArrayList<>(nombresParticipantes)))
                .build();
    }
}
