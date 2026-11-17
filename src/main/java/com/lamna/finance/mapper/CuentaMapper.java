package com.lamna.finance.mapper;

import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Usuario;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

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
                .usuario(usuario)
                .build();
    }

    public CuentaResponseDTO toResponseDTO(Cuenta cuenta) {
        log.debug("Mapeando entidad Cuenta a CuentaResponseDTO: {}", cuenta.getId());
        return CuentaResponseDTO.builder()
                .id(cuenta.getId())
                .nombre(cuenta.getNombre())
                .tipo(cuenta.getTipo())
                .saldo(cuenta.getSaldo())
                .usuarioId(cuenta.getUsuario() != null ? cuenta.getUsuario().getId() : null)
                .usuarioNombre(cuenta.getUsuario() != null ? cuenta.getUsuario().getNombre() : null)
                .build();
    }
}
