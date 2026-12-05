package com.lamna.api.v1;

import com.lamna.api.v1.controller.AccountApiController;
import com.lamna.api.v1.controller.AiApiController;
import com.lamna.api.v1.controller.AnalyticsApiController;
import com.lamna.api.v1.controller.AuthApiController;
import com.lamna.api.v1.controller.BankApiController;
import com.lamna.api.v1.controller.CategoryApiController;
import com.lamna.api.v1.controller.DashboardApiController;
import com.lamna.api.v1.controller.TransactionApiController;
import com.lamna.api.v1.dto.AnalyticsPeriod;
import com.lamna.api.v1.dto.AnalyticsResponse;
import com.lamna.api.v1.dto.DashboardResponse;
import com.lamna.api.v1.service.AnalyticsApiService;
import com.lamna.api.v1.service.ApiV1Mapper;
import com.lamna.api.v1.service.DashboardApiService;
import com.lamna.chat.api.ChatController;
import com.lamna.finance.bank.BankCatalog;
import com.lamna.finance.controller.DashboardController;
import com.lamna.finance.controller.api.AnalisisController;
import com.lamna.finance.controller.api.FinanzasApiController;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.BancoInvalidoException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.repository.projection.CategoriaTotalProjection;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.TransaccionProgramadaService;
import com.lamna.finance.service.TransaccionService;
import com.lamna.shared.InfoController;
import com.lamna.shared.PrivacidadController;
import com.lamna.shared.SpaForwardController;
import com.lamna.shared.exception.ErrorResponseDTO;
import com.lamna.shared.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApiV1BackendUnitTest {

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private TransaccionProgramadaRepository transaccionProgramadaRepository;

    private CuentaService cuentaService;
    private TransaccionProgramadaService transaccionProgramadaService;

    @BeforeEach
    void setUp() {
        cuentaService = new CuentaService(cuentaRepository, usuarioRepository, new CuentaMapper());
        TransaccionService transaccionService = new TransaccionService(
                transaccionRepository, cuentaRepository, new TransaccionMapper(), cuentaService);
        transaccionProgramadaService = new TransaccionProgramadaService(
                transaccionProgramadaRepository, cuentaRepository, transaccionService, null, null);
    }

    @Test
    void noDebeHaberRutasAmbiguasEntreControladoresLegacyYV1() {
        List<Class<?>> allControllers = List.of(
                DashboardController.class,
                PrivacidadController.class,
                SpaForwardController.class,
                InfoController.class,
                FinanzasApiController.class,
                AnalisisController.class,
                ChatController.class,
                AuthApiController.class,
                BankApiController.class,
                DashboardApiController.class,
                AccountApiController.class,
                TransactionApiController.class,
                AnalyticsApiController.class,
                CategoryApiController.class,
                AiApiController.class
        );

        Set<String> seenMappings = new HashSet<>();
        List<String> duplicates = new ArrayList<>();

        for (Class<?> controller : allControllers) {
            RequestMapping classMapping = AnnotatedElementUtils.findMergedAnnotation(controller, RequestMapping.class);
            String[] prefixes = (classMapping != null && classMapping.path().length > 0)
                    ? classMapping.path()
                    : new String[]{""};

            for (Method method : controller.getDeclaredMethods()) {
                RequestMapping methodMapping = AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping.class);
                if (methodMapping == null) {
                    continue;
                }
                RequestMethod[] httpMethods = methodMapping.method().length > 0
                        ? methodMapping.method()
                        : new RequestMethod[]{RequestMethod.GET};
                String[] paths = methodMapping.path().length > 0
                        ? methodMapping.path()
                        : new String[]{""};

                for (String prefix : prefixes) {
                    for (String path : paths) {
                        String fullPath = normalizePath(prefix + path);
                        for (RequestMethod httpMethod : httpMethods) {
                            String signature = httpMethod.name() + " " + fullPath;
                            if (!seenMappings.add(signature)) {
                                duplicates.add(signature + " (" + controller.getSimpleName() + "." + method.getName() + ")");
                            }
                        }
                    }
                }
            }
        }

        assertThat(duplicates).isEmpty();
        assertThat(seenMappings).contains(
                "GET /",
                "GET /login",
                "GET /dashboard",
                "GET /transactions",
                "GET /analytics",
                "GET /ai",
                "GET /accounts",
                "GET /profile",
                "GET /api/v1/auth/me",
                "POST /api/v1/auth/logout",
                "GET /api/v1/banks",
                "GET /api/v1/dashboard",
                "GET /api/v1/accounts",
                "POST /api/v1/accounts",
                "PUT /api/v1/accounts/{id}",
                "DELETE /api/v1/accounts/{id}",
                "GET /api/v1/transactions",
                "POST /api/v1/transactions",
                "PUT /api/v1/transactions/{id}",
                "DELETE /api/v1/transactions/{id}",
                "GET /api/v1/analytics",
                "POST /api/v1/ai/chat",
                "GET /api/v1/ai/chat/stream",
                "POST /api/v1/ai/categorize",
                "POST /api/v1/ai/documents/analyze",
                "GET /api/v1/ai/conversations"
        );
    }

    @Test
    void spaForwardControllerDebeResponder200YReenviarAIndexHtmlEnLoginYRutasSpa() throws Exception {
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new SpaForwardController()).build();

        for (String route : List.of("/", "/login", "/dashboard", "/transactions", "/analytics", "/ai", "/accounts", "/profile")) {
            mockMvc.perform(get(route))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"));
        }
    }

    @Test
    void dashboardApiServiceDebeCalcularBalanceTotalesVariacionYCuentasConBankCodeNullable() {
        UUID userId = UUID.randomUUID();
        UUID acc1Id = UUID.randomUUID();
        UUID acc2Id = UUID.randomUUID();
        Usuario owner = Usuario.builder().id(userId).nombre("Ana").email("ana@lamna.dev").build();

        ApiV1Mapper mapper = new ApiV1Mapper(new BankCatalog());
        DashboardApiService service = new DashboardApiService(
                cuentaService, transaccionRepository, transaccionProgramadaService, mapper);

        Cuenta cuentaBbva = Cuenta.builder()
                .id(acc1Id).nombre("Principal").tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1500.00")).bankCode("BBVA").usuario(owner).build();
        Cuenta cuentaLegacy = Cuenta.builder()
                .id(acc2Id).nombre("Cuenta Legacy").tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00")).bankCode(null).usuario(owner).build();

        when(transaccionProgramadaRepository.findPendientesUsuarioHasta(eq(userId), any())).thenReturn(List.of());
        when(cuentaRepository.findAllAccesiblesByUsuarioId(userId)).thenReturn(List.of(cuentaBbva, cuentaLegacy));
        when(transaccionRepository.sumarPorTipo(eq(userId), any(), any(), isNull(), isNull()))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "2400.00"),
                        tipoProjection(TipoTransaccion.GASTO, "800.00")
                ))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "2000.00"),
                        tipoProjection(TipoTransaccion.GASTO, "1000.00")
                ));
        when(transaccionRepository.findRecientesByUsuarioId(userId, PageRequest.of(0, 5)))
                .thenReturn(List.of(
                        Transaccion.builder()
                                .id(UUID.randomUUID())
                                .concepto("Supermercado")
                                .importe(new BigDecimal("45.20"))
                                .tipo(TipoTransaccion.GASTO)
                                .categoria("SUPERMERCADO")
                                .fecha(LocalDateTime.now())
                                .cuenta(cuentaBbva)
                                .build()
                ));

        DashboardResponse response = service.getDashboard(userId);

        assertThat(response.totalBalance()).isEqualByComparingTo("2000.00");
        assertThat(response.monthlyIncome()).isEqualByComparingTo("2400.00");
        assertThat(response.monthlyExpenses()).isEqualByComparingTo("800.00");
        assertThat(response.monthlyNet()).isEqualByComparingTo("1600.00");
        assertThat(response.balanceVariationPercent()).isEqualTo(60.0);
        assertThat(response.incomeVariationPercent()).isEqualTo(20.0);
        assertThat(response.expensesVariationPercent()).isEqualTo(-20.0);
        assertThat(response.accounts()).hasSize(2);
        assertThat(response.accounts().get(0).bankCode()).isEqualTo("BBVA");
        assertThat(response.accounts().get(0).bank().brandColor()).isEqualTo("#004481");
        assertThat(response.accounts().get(1).bankCode()).isNull();
        assertThat(response.accounts().get(1).bank()).isNull();
        assertThat(response.recentTransactions()).hasSize(1);
        assertThat(response.recentTransactions().get(0).accountBankCode()).isEqualTo("BBVA");
    }

    @Test
    void analyticsApiServiceDebeGenerarDoceMesesYDesgloseGastosEIngresosParaPeriodoYear() {
        UUID userId = UUID.randomUUID();
        AnalyticsApiService service = new AnalyticsApiService(
                cuentaRepository, transaccionRepository, transaccionProgramadaService);

        when(transaccionProgramadaRepository.findPendientesUsuarioHasta(eq(userId), any())).thenReturn(List.of());
        when(transaccionRepository.sumarPorTipo(eq(userId), any(), any(), isNull(), isNull()))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "3000.00"),
                        tipoProjection(TipoTransaccion.GASTO, "1200.00")
                ));
        when(transaccionRepository.sumarPorCategoriaYTipo(eq(userId), eq(TipoTransaccion.GASTO), any(), any(), isNull()))
                .thenReturn(List.of(categoriaProjection("HOGAR", "900.00", 3L)));
        when(transaccionRepository.sumarPorCategoriaYTipo(eq(userId), eq(TipoTransaccion.INGRESO), any(), any(), isNull()))
                .thenReturn(List.of(categoriaProjection("NOMINA", "3000.00", 2L)));
        when(transaccionRepository.findFiltradas(eq(userId), any(), any(), isNull(), isNull(), isNull()))
                .thenReturn(List.of(
                        Transaccion.builder()
                                .concepto("Nómina").importe(new BigDecimal("3000.00"))
                                .tipo(TipoTransaccion.INGRESO).categoria("NOMINA")
                                .fecha(LocalDateTime.of(2026, 3, 1, 9, 0)).build(),
                        Transaccion.builder()
                                .concepto("Alquiler").importe(new BigDecimal("1200.00"))
                                .tipo(TipoTransaccion.GASTO).categoria("HOGAR")
                                .fecha(LocalDateTime.of(2026, 3, 5, 10, 0)).build()
                ));

        AnalyticsResponse result = service.getAnalytics(userId, AnalyticsPeriod.YEAR, LocalDate.of(2026, 6, 15), null);

        assertThat(result.period()).isEqualTo("year");
        assertThat(result.startDate()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(result.endDate()).isEqualTo(LocalDate.of(2026, 12, 31));
        assertThat(result.timeline()).hasSize(12);
        assertThat(result.timeline().get(2).label()).isEqualTo("Mar");
        assertThat(result.timeline().get(2).income()).isEqualByComparingTo("3000.00");
        assertThat(result.timeline().get(2).expenses()).isEqualByComparingTo("1200.00");
        assertThat(result.timeline().get(2).net()).isEqualByComparingTo("1800.00");
        assertThat(result.expensesByCategory()).hasSize(1);
        assertThat(result.incomeByCategory()).hasSize(1);
        assertThat(result.savingsRate()).isEqualTo(60.0);
    }

    @Test
    void cuentaServiceActualizarDebeValidarPropietarioYBankCode() {
        UUID ownerId = UUID.randomUUID();
        UUID memberId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();

        Usuario owner = Usuario.builder().id(ownerId).nombre("Ana").email("ana@lamna.dev").build();
        Usuario member = Usuario.builder().id(memberId).nombre("Luis").email("luis@lamna.dev").build();
        Cuenta cuenta = Cuenta.builder()
                .id(accountId)
                .nombre("Ahorro")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("1000.00"))
                .usuario(owner)
                .codigoInvitacion("LMN-ABC123")
                .miembros(new HashSet<>(Set.of(member)))
                .build();

        when(cuentaRepository.findByIdForUpdate(accountId)).thenReturn(Optional.of(cuenta));
        when(cuentaRepository.save(any(Cuenta.class))).thenAnswer(inv -> inv.getArgument(0));

        // Miembro no propietario recibe 403 (AccessDeniedException)
        assertThatThrownBy(() -> cuentaService.actualizarCuentaDeUsuario(
                accountId, memberId, "Nuevo", TipoCuenta.CONJUNTA, null, "ING"))
                .isInstanceOf(AccessDeniedException.class);

        // Usuario ajeno recibe 404 (protección IDOR)
        assertThatThrownBy(() -> cuentaService.actualizarCuentaDeUsuario(
                accountId, strangerId, "Nuevo", TipoCuenta.CONJUNTA, null, "ING"))
                .isInstanceOf(CuentaNoEncontradaException.class);

        // Banco inválido recibe 400
        assertThatThrownBy(() -> cuentaService.actualizarCuentaDeUsuario(
                accountId, ownerId, "Nuevo", TipoCuenta.CONJUNTA, null, "INVALID_BANK"))
                .isInstanceOf(BancoInvalidoException.class);

        // Propietario con banco válido actualiza correctamente
        CuentaResponseDTO updated = cuentaService.actualizarCuentaDeUsuario(
                accountId, ownerId, "Ahorro ING", TipoCuenta.CONJUNTA, new BigDecimal("1250.00"), "ing");
        assertThat(updated.nombre()).isEqualTo("Ahorro ING");
        assertThat(updated.bankCode()).isEqualTo("ING");
        assertThat(updated.saldo()).isEqualByComparingTo("1250.00");
    }

    @Test
    void globalExceptionHandlerDebeDevolverEsquemaUniformePara400_401_403_404_500() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/accounts");

        ResponseEntity<ErrorResponseDTO> r400 = handler.handleLamnaException(new BancoInvalidoException("NOPE"), req);
        assertThat(r400.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(r400.getBody()).isNotNull();
        assertThat(r400.getBody().timestamp()).isNotNull();
        assertThat(r400.getBody().fieldErrors()).containsKey("bankCode");

        ResponseEntity<ErrorResponseDTO> r401 = handler.handleAuthenticationException(
                new BadCredentialsException("expired"), req);
        assertThat(r401.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(r401.getBody().timestamp()).isNotNull();
        assertThat(r401.getBody().fieldErrors()).isEmpty();

        ResponseEntity<ErrorResponseDTO> r403 = handler.handleAccessDeniedException(
                new AccessDeniedException("Solo el propietario"), req);
        assertThat(r403.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(r403.getBody().status()).isEqualTo(403);

        ResponseEntity<ErrorResponseDTO> r404 = handler.handleLamnaException(
                new CuentaNoEncontradaException(UUID.randomUUID()), req);
        assertThat(r404.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(r404.getBody().status()).isEqualTo(404);

        ResponseEntity<ErrorResponseDTO> r500 = handler.handleUnexpectedException(
                new RuntimeException("secret SQL detail"), req);
        assertThat(r500.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(r500.getBody().status()).isEqualTo(500);
        assertThat(r500.getBody().message()).doesNotContain("secret SQL detail");
    }

    private static String normalizePath(String raw) {
        String normalized = raw.replaceAll("//+", "/");
        if (normalized.length() > 1 && normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized.isEmpty() ? "/" : normalized;
    }

    private static TipoTotalProjection tipoProjection(TipoTransaccion tipo, String total) {
        return new TipoTotalProjection() {
            @Override
            public TipoTransaccion getTipo() {
                return tipo;
            }

            @Override
            public BigDecimal getTotal() {
                return new BigDecimal(total);
            }
        };
    }

    private static CategoriaTotalProjection categoriaProjection(String categoria, String total, long cantidad) {
        return new CategoriaTotalProjection() {
            @Override
            public String getCategoria() {
                return categoria;
            }

            @Override
            public BigDecimal getTotal() {
                return new BigDecimal(total);
            }

            @Override
            public long getCantidad() {
                return cantidad;
            }
        };
    }
}
