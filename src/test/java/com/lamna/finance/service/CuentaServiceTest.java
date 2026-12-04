package com.lamna.finance.service;

import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CuentaServiceTest {

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    private CuentaService cuentaService;

    @BeforeEach
    void setUp() {
        cuentaService = new CuentaService(cuentaRepository, usuarioRepository, new CuentaMapper());
    }

    @Test
    void eliminarCuentaDeUsuarioDebeEliminarCuandoPerteneceAlPropietario() {
        UUID usuarioId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(usuarioId).email("ana@lamna.dev").nombre("Ana").build();
        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1500.00"))
                .usuario(propietario)
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        cuentaService.eliminarCuentaDeUsuario(cuentaId, usuarioId);

        verify(cuentaRepository).findByIdForUpdate(cuentaId);
        verify(cuentaRepository).delete(cuenta);
    }

    @Test
    void eliminarCuentaDeUsuarioDebeRechazarPorIdorSiPerteneceAOtroUsuario() {
        UUID propietarioId = UUID.randomUUID();
        UUID atacanteId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Ahorro Privado")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("4000.00"))
                .usuario(propietario)
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        assertThatThrownBy(() -> cuentaService.eliminarCuentaDeUsuario(cuentaId, atacanteId))
                .isInstanceOf(CuentaNoEncontradaException.class)
                .hasMessageContaining(cuentaId.toString());

        verify(cuentaRepository, never()).delete(any());
    }

    @Test
    void eliminarCuentaDeUsuarioDebeLanzarCuentaNoEncontradaCuandoNoExiste() {
        UUID usuarioId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cuentaService.eliminarCuentaDeUsuario(cuentaId, usuarioId))
                .isInstanceOf(CuentaNoEncontradaException.class)
                .hasMessageContaining(cuentaId.toString());

        verify(cuentaRepository, never()).delete(any());
    }
}
