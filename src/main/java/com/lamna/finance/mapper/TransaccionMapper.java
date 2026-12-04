package com.lamna.finance.mapper;

import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Transaccion;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Locale;

@Slf4j
@Component
@RequiredArgsConstructor
public class TransaccionMapper {

    public Transaccion toEntity(CrearTransaccionDTO dto, Cuenta cuenta) {
        log.debug("Mapeando CrearTransaccionDTO a entidad Transaccion: {}", dto.concepto());
        LocalDateTime fechaTransaccion = dto.fecha() != null
                ? dto.fecha().atTime(LocalTime.now())
                : LocalDateTime.now();
        return Transaccion.builder()
                .concepto(dto.concepto())
                .importe(dto.importe())
                .tipo(dto.tipo())
                .categoria(normalizarCategoria(dto.categoria()))
                .fecha(fechaTransaccion)
                .cuenta(cuenta)
                .build();
    }

    public TransaccionResponseDTO toResponseDTO(Transaccion transaccion) {
        log.debug("Mapeando entidad Transaccion a TransaccionResponseDTO: {}", transaccion.getId());
        return TransaccionResponseDTO.builder()
                .id(transaccion.getId())
                .concepto(transaccion.getConcepto())
                .importe(transaccion.getImporte())
                .tipo(transaccion.getTipo())
                .categoria(normalizarCategoria(transaccion.getCategoria()))
                .fecha(transaccion.getFecha())
                .cuentaId(transaccion.getCuenta() != null ? transaccion.getCuenta().getId() : null)
                .cuentaNombre(transaccion.getCuenta() != null ? transaccion.getCuenta().getNombre() : null)
                .transferenciaGrupoId(transaccion.getTransferenciaGrupoId())
                .build();
    }

    public static String normalizarCategoria(String categoria) {
        if (!StringUtils.hasText(categoria)) {
            return CategoriaTransaccion.OTROS.name();
        }
        return categoria.trim().toUpperCase(Locale.ROOT);
    }
}
