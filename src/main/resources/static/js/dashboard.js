// =========================================================================
// Lamna Dashboard · ESM Modular Frontend (Obsidiana + Azul Glaciar + Motion)
// =========================================================================

import { triggerDistortionWave } from './distortion-wave.js';
import { initCharts, updateCharts, refreshChartsTheme, colorCategoria, registrarCategorias } from './charts.js';

const CATEGORIAS_META = {
    SUPERMERCADO: { icon: 'shopping_cart', label: 'Supermercado', color: '#38BDF8' },
    RESTAURANTES: { icon: 'restaurant', label: 'Restaurantes', color: '#818CF8' },
    HOGAR: { icon: 'home', label: 'Hogar', color: '#60A5FA' },
    TRANSPORTE: { icon: 'directions_car', label: 'Transporte', color: '#2DD4BF' },
    OCIO: { icon: 'confirmation_number', label: 'Ocio', color: '#A78BFA' },
    SALUD: { icon: 'medical_services', label: 'Salud', color: '#34D399' },
    SUSCRIPCIONES: { icon: 'subscriptions', label: 'Suscripciones', color: '#F472B6' },
    ROPA: { icon: 'checkroom', label: 'Ropa', color: '#FBBF24' },
    NOMINA: { icon: 'payments', label: 'Nómina', color: '#4ADE80' },
    AHORRO: { icon: 'savings', label: 'Ahorro', color: '#22D3EE' },
    OTROS: { icon: 'more_horiz', label: 'Otros', color: '#94A3B8' },
    TRANSFERENCIA: { icon: 'swap_horiz', label: 'Transferencia', color: '#60A5FA' }
};

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];
const DIAS_SEMANA_ISO = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const FORMATEADOR_NUM = new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

// Motion (cargado dinámicamente con degradación segura)
let motionAnimate = null;
let motionStagger = null;

function metaCategoria(codigo) {
    const clave = String(codigo || 'OTROS').toUpperCase();
    return CATEGORIAS_META[clave] || { icon: 'more_horiz', label: codigo || 'Otros', color: '#94A3B8' };
}

function escapeHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto == null ? '' : String(texto);
    return div.innerHTML;
}

function obtenerCabecerasCsrf(extra = {}) {
    const headers = Object.assign({}, extra);
    const csrfTokenMeta = document.querySelector("meta[name='_csrf']");
    const csrfHeaderMeta = document.querySelector("meta[name='_csrf_header']");
    if (csrfTokenMeta && csrfHeaderMeta && csrfHeaderMeta.content && csrfTokenMeta.content) {
        headers[csrfHeaderMeta.content] = csrfTokenMeta.content;
    }
    return headers;
}

function normalizarTexto(texto) {
    return String(texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function formatearFechaISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
}

function parsearFechaISO(iso) {
    if (!iso || typeof iso !== 'string') {
        return new Date();
    }
    const partes = iso.split('-').map(Number);
    if (partes.length !== 3 || partes.some(Number.isNaN)) {
        return new Date();
    }
    return new Date(partes[0], partes[1] - 1, partes[2]);
}

function formatearEuros(valor, mostrarSignoPositivo) {
    const num = Number(valor) || 0;
    const absFormateado = FORMATEADOR_NUM.format(Math.abs(num));
    if (num < 0) {
        return '−' + absFormateado + ' €';
    }
    if (num > 0 && mostrarSignoPositivo) {
        return '+' + absFormateado + ' €';
    }
    return absFormateado + ' €';
}

function formatearFechaHora(isoDateTime) {
    if (!isoDateTime) {
        return '';
    }
    const date = new Date(isoDateTime);
    if (Number.isNaN(date.getTime())) {
        return String(isoDateTime);
    }
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = MESES_CORTOS[date.getMonth()];
    const horas = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    return dia + ' ' + mes + ' · ' + horas + ':' + mins;
}

function formatearRangoEtiqueta(periodo, fechaInicioISO, fechaFinISO) {
    const inicio = parsearFechaISO(fechaInicioISO);
    const fin = parsearFechaISO(fechaFinISO);

    if (periodo === 'DIA') {
        return inicio.getDate() + ' ' + MESES_CORTOS[inicio.getMonth()] + ' ' + inicio.getFullYear();
    }
    if (periodo === 'SEMANA') {
        const mismoMes = inicio.getMonth() === fin.getMonth() && inicio.getFullYear() === fin.getFullYear();
        if (mismoMes) {
            return inicio.getDate() + ' – ' + fin.getDate() + ' ' + MESES_CORTOS[fin.getMonth()];
        }
        return inicio.getDate() + ' ' + MESES_CORTOS[inicio.getMonth()]
            + ' – ' + fin.getDate() + ' ' + MESES_CORTOS[fin.getMonth()];
    }
    return MESES_LARGOS[inicio.getMonth()] + ' ' + inicio.getFullYear();
}

function formatearRangoCompleto(fechaInicioISO, fechaFinISO) {
    const inicio = parsearFechaISO(fechaInicioISO);
    const fin = parsearFechaISO(fechaFinISO);
    const iTxt = String(inicio.getDate()).padStart(2, '0') + ' ' + MESES_CORTOS[inicio.getMonth()];
    const fTxt = String(fin.getDate()).padStart(2, '0') + ' ' + MESES_CORTOS[fin.getMonth()] + ' ' + fin.getFullYear();
    if (fechaInicioISO === fechaFinISO) {
        return fTxt;
    }
    return iTxt + ' – ' + fTxt;
}

function generarUUID() {
    return (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : 'conv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);
}

// =========================================================================
// Estado centralizado
// =========================================================================
const estado = {
    periodo: 'MES',
    fecha: formatearFechaISO(new Date()),
    cuentaId: null,
    categoria: null,
    tipo: null,
    busqueda: ''
};

const kpiValoresPrevios = {
    saldoTotal: 0,
    ingresos: 0,
    gastos: 0,
    balanceNeto: 0
};

let transaccionesPeriodoActual = [];
let cuentasActuales = [];
let categoriasUsuarioActuales = [];
let iconosDisponiblesActuales = [];
let firmaCuentasActual = null;
let hayCuentasConjuntas = Boolean(document.querySelector('[data-cuenta-tipo="CONJUNTA"]'));
let vistaPrincipalActiva = 'resumen';
let movimientosHoyActual = null;
let resumenAbortController = null;
let flatpickrInstancia = null;

// Callbacks de apertura de modales y recordatorio (conectados al inicializar)
let abrirModalNuevaTransaccionConFecha = () => {};
let abrirModalEditarTransaccion = () => {};
let abrirModalEliminarTransaccion = () => {};
let abrirModalEliminarCuenta = () => {};
let abrirModalSalirCuenta = () => {};
let abrirModalConExtraccion = () => {};
let actualizarEstadoRecordatorioNocturno = () => {};
let sincronizarChipsCategoriaModal = () => {};

// =========================================================================
// Referencias DOM
// =========================================================================
const dashboardBento = document.getElementById('dashboard-bento');
const toastContainer = document.getElementById('toast-container');
const flashData = document.getElementById('flash-data');

const btnToggleTema = document.getElementById('btn-toggle-tema');
const iconoTema = document.getElementById('icono-tema');

const segmentedPeriodo = document.getElementById('segmented-periodo');
const botonesPeriodo = Array.from(document.querySelectorAll('[data-periodo]'));
const btnFechaAnterior = document.getElementById('btn-fecha-anterior');
const btnFechaSiguiente = document.getElementById('btn-fecha-siguiente');
const btnFechaSelector = document.getElementById('btn-fecha-selector');
const inputFechaPicker = document.getElementById('input-fecha-picker');
const labelFechaActiva = document.getElementById('label-fecha-activa');

const kpiSaldoTotal = document.getElementById('kpi-saldo-total');
const kpiIngresos = document.getElementById('kpi-ingresos');
const kpiGastos = document.getElementById('kpi-gastos');
const kpiBalanceNeto = document.getElementById('kpi-balance-neto');
const heroPeriodoRango = document.getElementById('hero-periodo-rango');
const heroFiltroCuentaBadge = document.getElementById('hero-filtro-cuenta-badge');
const heroFiltroCuentaNombre = document.getElementById('hero-filtro-cuenta-nombre');

const listaCuentasEl = document.getElementById('lista-cuentas');
const cuentasVacioEl = document.getElementById('cuentas-vacio');
const cuentasSyncIndicador = document.getElementById('cuentas-sync-indicador');
const cuentasContador = document.getElementById('cuentas-contador');
const cuentasFiltroEstado = document.getElementById('cuentas-filtro-estado');

function obtenerTarjetasCuenta() {
    return listaCuentasEl ? Array.from(listaCuentasEl.querySelectorAll('[data-cuenta-id]')) : [];
}

function obtenerCuentasActuales() {
    if (cuentasActuales.length > 0) {
        return cuentasActuales;
    }
    const select = document.getElementById('transaccion-cuenta');
    if (select) {
        return Array.from(select.options)
            .filter((opt) => opt.value)
            .map((opt) => ({ id: opt.value, nombre: opt.textContent || 'Cuenta' }));
    }
    return obtenerTarjetasCuenta().map((card) => ({
        id: card.dataset.cuentaId,
        nombre: card.dataset.cuentaNombre || 'Cuenta'
    }));
}

const pulsoLider = document.getElementById('pulso-lider');
const pulsoBarra = document.getElementById('pulso-barra');
const pulsoLeyenda = document.getElementById('pulso-leyenda');

const segmentedVista = document.getElementById('segmented-vista');
const botonesVistaPrincipal = Array.from(document.querySelectorAll('[data-vista-principal]'));
const vistaResumen = document.getElementById('vista-resumen');
const vistaMovimientos = document.getElementById('vista-movimientos');
const tabMovimientosCount = document.getElementById('tab-movimientos-count');
const resumenMovimientosCount = document.getElementById('resumen-movimientos-count');
const btnVerMovimientosPeriodo = document.getElementById('btn-ver-movimientos-periodo');
const btnResumenVerFiltrados = document.getElementById('btn-resumen-ver-filtrados');
const resumenFiltroRapidoTexto = document.getElementById('resumen-filtro-rapido-texto');

const feedContador = document.getElementById('feed-contador');
const segmentedTipo = document.getElementById('segmented-tipo');
const botonesFiltroTipo = Array.from(document.querySelectorAll('[data-filtro-tipo]'));

const popoverCategoriaWrap = document.getElementById('popover-categoria-wrap');
const btnPopoverCategoria = document.getElementById('btn-popover-categoria');
const labelFiltroCategoria = document.getElementById('label-filtro-categoria');
const popoverCategorias = document.getElementById('popover-categorias');
const popoverCategoriasGrid = document.getElementById('popover-categorias-grid');
const selectFiltroCuenta = document.getElementById('select-filtro-cuenta');

function obtenerItemsPopoverCategoria() {
    return popoverCategorias ? Array.from(popoverCategorias.querySelectorAll('[data-filtro-categoria]')) : [];
}

const inputBuscarConcepto = document.getElementById('input-buscar-concepto');
const btnLimpiarBusqueda = document.getElementById('btn-limpiar-busqueda');
const btnLimpiarFiltros = document.getElementById('btn-limpiar-filtros');
const badgeFiltrosActivos = document.getElementById('badge-filtros-activos');

const listaTransacciones = document.getElementById('lista-transacciones');
const feedVacio = document.getElementById('feed-vacio');
const feedVacioSubtitulo = document.getElementById('feed-vacio-subtitulo');

// =========================================================================
// 1. Motion Primitives (Motion CDN + Sliding Pill + Spotlight)
// =========================================================================
async function inicializarMotion() {
    try {
        const mod = await import('https://cdn.jsdelivr.net/npm/motion@11.15.0/+esm');
        if (mod && typeof mod.animate === 'function') {
            motionAnimate = mod.animate;
            motionStagger = typeof mod.stagger === 'function' ? mod.stagger : null;
        }
    } catch (_) {
        // Degradación segura si el CDN de Motion no está disponible
        motionAnimate = null;
        motionStagger = null;
    }

    const bentoCards = document.querySelectorAll('.bento-card');
    if (motionAnimate && bentoCards.length > 0) {
        try {
            motionAnimate(
                bentoCards,
                { opacity: [0, 1], y: [10, 0] },
                {
                    delay: motionStagger ? motionStagger(0.04) : 0,
                    duration: 0.35,
                    ease: [0.22, 1, 0.36, 1]
                }
            );
        } catch (_) {
            // Mantener tarjetas visibles si la animación fallara
        }
    }
}

function actualizarIndicadorDeslizante(contenedor, inmediato) {
    if (!contenedor) {
        return;
    }
    const indicador = contenedor.querySelector('.segmented-indicator');
    const activo = contenedor.querySelector('.segmented-btn.is-active');
    if (!indicador || !activo) {
        return;
    }

    const x = activo.offsetLeft;
    const width = activo.offsetWidth;
    if (width <= 0) {
        return;
    }

    if (inmediato || !motionAnimate) {
        indicador.classList.toggle('css-fallback', !inmediato);
        indicador.style.width = width + 'px';
        indicador.style.transform = 'translateX(' + x + 'px)';
        indicador.classList.add('is-ready');
        return;
    }

    indicador.classList.remove('css-fallback');
    indicador.classList.add('is-ready');
    try {
        motionAnimate(
            indicador,
            { x: x, width: width },
            { type: 'spring', stiffness: 460, damping: 34 }
        );
    } catch (_) {
        indicador.classList.add('css-fallback');
        indicador.style.width = width + 'px';
        indicador.style.transform = 'translateX(' + x + 'px)';
    }
}

function cambiarVistaPrincipal(nuevaVista, inmediato = false) {
    const destino = (nuevaVista === 'movimientos') ? 'movimientos' : 'resumen';
    vistaPrincipalActiva = destino;

    if (vistaResumen) {
        vistaResumen.classList.toggle('hidden', destino !== 'resumen');
    }
    if (vistaMovimientos) {
        vistaMovimientos.classList.toggle('hidden', destino !== 'movimientos');
    }

    botonesVistaPrincipal.forEach((btn) => {
        const activo = btn.dataset.vistaPrincipal === destino;
        btn.classList.toggle('is-active', activo);
        btn.setAttribute('aria-selected', String(activo));
        btn.setAttribute('aria-pressed', String(activo));
    });
    actualizarIndicadorDeslizante(segmentedVista, inmediato);

    if (destino === 'movimientos') {
        requestAnimationFrame(() => {
            actualizarIndicadorDeslizante(segmentedTipo, true);
        });
    } else {
        requestAnimationFrame(() => {
            refreshChartsTheme();
        });
    }
}

function inicializarIndicadoresDeslizantes() {
    const alinearTodos = () => {
        actualizarIndicadorDeslizante(segmentedPeriodo, true);
        actualizarIndicadorDeslizante(segmentedVista, true);
        actualizarIndicadorDeslizante(segmentedTipo, true);
    };

    requestAnimationFrame(alinearTodos);
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(alinearTodos).catch(() => {});
    }

    let resizeRaf = null;
    window.addEventListener('resize', () => {
        if (resizeRaf) {
            cancelAnimationFrame(resizeRaf);
        }
        resizeRaf = requestAnimationFrame(() => {
            resizeRaf = null;
            alinearTodos();
        });
    });
}

function inicializarSpotlightTarjetas() {
    document.querySelectorAll('.bento-card').forEach((card) => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', (e.clientX - rect.left) + 'px');
            card.style.setProperty('--mouse-y', (e.clientY - rect.top) + 'px');
        });
    });
}

// =========================================================================
// 2. Toasts flotantes en píldora
// =========================================================================
function mostrarToast(mensaje, tipo = 'info', duracionMs = 4000, opciones = {}) {
    if (!toastContainer || !mensaje) {
        return;
    }
    const icono = tipo === 'success'
        ? 'check_circle'
        : (tipo === 'error' ? 'error' : 'info');

    const toast = document.createElement('div');
    toast.className = 'lamna-toast toast-' + tipo;
    toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    const botonAccionHtml = (opciones && opciones.accion && opciones.accion.texto)
        ? '<button type="button" class="toast-action-btn" data-toast-action>' + escapeHtml(opciones.accion.texto) + '</button>'
        : '';
    toast.innerHTML =
        '<span class="material-symbols-rounded icon-sm icon-filled">' + icono + '</span>'
        + '<span class="flex-1">' + escapeHtml(mensaje) + '</span>'
        + botonAccionHtml
        + '<button type="button" data-toast-close class="inline-flex h-5 w-5 items-center justify-center rounded-full opacity-70 hover:opacity-100 transition" aria-label="Descartar aviso">'
        + '<span class="material-symbols-rounded" style="font-size:15px;">close</span>'
        + '</button>';

    let eliminado = false;
    function cerrarToast() {
        if (eliminado) {
            return;
        }
        eliminado = true;
        toast.classList.add('is-leaving');
        window.setTimeout(() => {
            toast.remove();
            if (toastContainer.children.length === 0 && typeof toastContainer.hidePopover === 'function') {
                try {
                    if (toastContainer.matches(':popover-open')) {
                        toastContainer.hidePopover();
                    }
                } catch (_) {
                    // Ignorar si el navegador no soporta Popover API
                }
            }
        }, 210);
    }

    const btnAccion = toast.querySelector('[data-toast-action]');
    if (btnAccion && opciones && opciones.accion && typeof opciones.accion.onClick === 'function') {
        btnAccion.addEventListener('click', () => {
            cerrarToast();
            opciones.accion.onClick();
        });
    }

    const btnCerrar = toast.querySelector('[data-toast-close]');
    if (btnCerrar) {
        btnCerrar.addEventListener('click', cerrarToast);
    }

    toastContainer.appendChild(toast);
    if (typeof toastContainer.showPopover === 'function') {
        try {
            if (toastContainer.matches(':popover-open')) {
                toastContainer.hidePopover();
            }
            toastContainer.showPopover();
        } catch (_) {
            // Degradación limpia a posicionamiento fixed
        }
    }
    if (!opciones || !opciones.persistente) {
        window.setTimeout(cerrarToast, duracionMs);
    }
}

function inicializarFlashToasts() {
    if (!flashData) {
        return;
    }
    const mensaje = flashData.dataset.mensaje;
    const error = flashData.dataset.error;
    if (mensaje && mensaje.trim()) {
        mostrarToast(mensaje.trim(), 'success', 4000);
    }
    if (error && error.trim()) {
        mostrarToast(error.trim(), 'error', 4500);
    }
}

// =========================================================================
// 3. Tema Claro / Oscuro automático + manual
// =========================================================================
function inicializarTema() {
    const mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function sincronizarIconoTema() {
        const esOscuro = document.documentElement.classList.contains('dark');
        if (iconoTema) {
            iconoTema.textContent = esOscuro ? 'light_mode' : 'dark_mode';
        }
        if (btnToggleTema) {
            btnToggleTema.setAttribute('aria-label', esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
            btnToggleTema.setAttribute('title', esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
        }
    }

    sincronizarIconoTema();

    if (btnToggleTema) {
        btnToggleTema.addEventListener('click', () => {
            const siguienteOscuro = !document.documentElement.classList.contains('dark');
            document.documentElement.classList.toggle('dark', siguienteOscuro);
            try {
                localStorage.setItem('lamna_theme', siguienteOscuro ? 'dark' : 'light');
            } catch (_) {
                // Ignorar si localStorage no está disponible
            }
            sincronizarIconoTema();
            refreshChartsTheme();
        });
    }

    if (mediaDark && mediaDark.addEventListener) {
        mediaDark.addEventListener('change', (e) => {
            let temaManual = null;
            try {
                temaManual = localStorage.getItem('lamna_theme');
            } catch (_) {
                temaManual = null;
            }
            if (!temaManual) {
                document.documentElement.classList.toggle('dark', e.matches);
                sincronizarIconoTema();
                refreshChartsTheme();
            }
        });
    }
}

// =========================================================================
// 4. CountUp.js + AutoAnimate (con fallback seguro)
// =========================================================================
function animarImporte(elemento, valorFinal, opciones = {}) {
    if (!elemento) {
        return;
    }
    const inicio = Number(opciones.startVal || 0);
    const fin = Number(valorFinal) || 0;
    const mostrarSignoPositivo = Boolean(opciones.mostrarSignoPositivo);

    const CountUpCtor = window.countUp && window.countUp.CountUp;
    if (typeof CountUpCtor === 'function') {
        const prefix = (mostrarSignoPositivo && fin > 0) ? '+' : '';
        const instancia = new CountUpCtor(elemento, fin, {
            startVal: inicio,
            decimalPlaces: 2,
            duration: typeof opciones.duration === 'number' ? opciones.duration : 0.5,
            separator: '.',
            decimal: ',',
            prefix: prefix,
            suffix: ' €'
        });
        if (!instancia.error) {
            instancia.start();
            return;
        }
    }

    elemento.textContent = formatearEuros(fin, mostrarSignoPositivo);
}

function animarSaldoTotalInicial() {
    if (!kpiSaldoTotal) {
        return;
    }
    const valor = parseFloat(kpiSaldoTotal.dataset.valor || '0');
    if (!Number.isNaN(valor)) {
        kpiValoresPrevios.saldoTotal = valor;
        animarImporte(kpiSaldoTotal, valor, { startVal: 0, duration: 0.7 });
    }
}

function inicializarAutoAnimate() {
    if (!listaTransacciones) {
        return;
    }
    import('https://cdn.jsdelivr.net/npm/@formkit/auto-animate@0.8.2/index.min.mjs')
        .then((modulo) => {
            if (modulo && typeof modulo.default === 'function') {
                modulo.default(listaTransacciones, { duration: 200, easing: 'ease-out' });
            }
        })
        .catch(() => {
            // Fallback silencioso si el CDN no está disponible
        });
}

// =========================================================================
// 5. Navegación de periodo y Flatpickr
// =========================================================================
function actualizarEtiquetaFechaLocal() {
    if (!labelFechaActiva) {
        return;
    }
    const ref = parsearFechaISO(estado.fecha);
    if (estado.periodo === 'DIA') {
        labelFechaActiva.textContent = formatearRangoEtiqueta('DIA', estado.fecha, estado.fecha);
    } else if (estado.periodo === 'SEMANA') {
        const diaSemana = ref.getDay();
        const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        const lunes = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diffLunes);
        const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
        labelFechaActiva.textContent = formatearRangoEtiqueta(
            'SEMANA',
            formatearFechaISO(lunes),
            formatearFechaISO(domingo)
        );
    } else {
        labelFechaActiva.textContent = MESES_LARGOS[ref.getMonth()] + ' ' + ref.getFullYear();
    }
}

function calcularSaltoAdelanteSuperaHoy() {
    const hoyISO = formatearFechaISO(new Date());
    const actual = parsearFechaISO(estado.fecha);

    if (estado.periodo === 'DIA') {
        const manana = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + 1);
        return formatearFechaISO(manana) > hoyISO;
    }
    if (estado.periodo === 'SEMANA') {
        const diaSemana = actual.getDay();
        const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        const lunesSiguiente = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + diffLunes + 7);
        return formatearFechaISO(lunesSiguiente) > hoyISO;
    }
    const inicioMesSiguiente = new Date(actual.getFullYear(), actual.getMonth() + 1, 1);
    return formatearFechaISO(inicioMesSiguiente) > hoyISO;
}

function actualizarEstadoBotonSiguiente() {
    if (!btnFechaSiguiente) {
        return;
    }
    const bloqueado = calcularSaltoAdelanteSuperaHoy();
    btnFechaSiguiente.disabled = bloqueado;
    btnFechaSiguiente.setAttribute('aria-disabled', String(bloqueado));
}

function desplazarFecha(delta) {
    const hoyISO = formatearFechaISO(new Date());
    if (delta > 0 && calcularSaltoAdelanteSuperaHoy()) {
        actualizarEstadoBotonSiguiente();
        return;
    }

    const actual = parsearFechaISO(estado.fecha);
    let nuevaFecha;
    if (estado.periodo === 'DIA') {
        nuevaFecha = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + delta);
    } else if (estado.periodo === 'SEMANA') {
        nuevaFecha = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + (delta * 7));
    } else {
        nuevaFecha = new Date(actual.getFullYear(), actual.getMonth() + delta, 1);
    }

    let nuevaFechaISO = formatearFechaISO(nuevaFecha);
    if (nuevaFechaISO > hoyISO) {
        nuevaFechaISO = hoyISO;
    }
    estado.fecha = nuevaFechaISO;

    if (flatpickrInstancia) {
        flatpickrInstancia.setDate(estado.fecha, false);
    } else if (inputFechaPicker) {
        inputFechaPicker.value = estado.fecha;
    }
    actualizarEtiquetaFechaLocal();
    actualizarEstadoBotonSiguiente();
    cargarResumenFinanciero();
}

function inicializarFlatpickr() {
    actualizarEtiquetaFechaLocal();
    actualizarEstadoBotonSiguiente();

    if (typeof window.flatpickr === 'function' && inputFechaPicker) {
        const localeEs = (window.flatpickr.l10ns && window.flatpickr.l10ns.es)
            ? Object.assign({}, window.flatpickr.l10ns.es, { firstDayOfWeek: 1 })
            : { firstDayOfWeek: 1 };

        flatpickrInstancia = window.flatpickr(inputFechaPicker, {
            locale: localeEs,
            dateFormat: 'Y-m-d',
            defaultDate: estado.fecha,
            maxDate: 'today',
            disableMobile: true,
            positionElement: btnFechaSelector || inputFechaPicker,
            onChange: (_selectedDates, dateStr) => {
                const hoyISO = formatearFechaISO(new Date());
                if (dateStr && dateStr <= hoyISO && dateStr !== estado.fecha) {
                    estado.fecha = dateStr;
                    actualizarEtiquetaFechaLocal();
                    actualizarEstadoBotonSiguiente();
                    cargarResumenFinanciero();
                }
            }
        });

        if (btnFechaSelector) {
            btnFechaSelector.addEventListener('click', () => {
                flatpickrInstancia.set('maxDate', 'today');
                flatpickrInstancia.open();
            });
        }
    } else if (btnFechaSelector && inputFechaPicker) {
        inputFechaPicker.type = 'date';
        inputFechaPicker.value = estado.fecha;
        inputFechaPicker.max = formatearFechaISO(new Date());
        inputFechaPicker.readOnly = false;
        btnFechaSelector.addEventListener('click', () => {
            inputFechaPicker.max = formatearFechaISO(new Date());
            if (typeof inputFechaPicker.showPicker === 'function') {
                inputFechaPicker.showPicker();
            } else {
                inputFechaPicker.focus();
            }
        });
        inputFechaPicker.addEventListener('change', () => {
            const hoyISO = formatearFechaISO(new Date());
            if (inputFechaPicker.value && inputFechaPicker.value <= hoyISO) {
                estado.fecha = inputFechaPicker.value;
                actualizarEtiquetaFechaLocal();
                actualizarEstadoBotonSiguiente();
                cargarResumenFinanciero();
            } else if (inputFechaPicker.value > hoyISO) {
                inputFechaPicker.value = estado.fecha;
            }
        });
    }

    if (btnFechaAnterior) {
        btnFechaAnterior.addEventListener('click', () => desplazarFecha(-1));
    }
    if (btnFechaSiguiente) {
        btnFechaSiguiente.addEventListener('click', () => desplazarFecha(1));
    }
}

// =========================================================================
// 6. Popover de Categorías estilo Linear
// =========================================================================
function estaPopoverAbierto() {
    return Boolean(popoverCategorias && !popoverCategorias.classList.contains('hidden'));
}

function abrirPopoverCategoria() {
    if (!popoverCategorias || estaPopoverAbierto()) {
        return;
    }
    popoverCategorias.style.left = '0';
    popoverCategorias.style.right = 'auto';
    popoverCategorias.style.transformOrigin = 'top left';
    popoverCategorias.classList.remove('hidden');

    const rect = popoverCategorias.getBoundingClientRect();
    if (rect.right > window.innerWidth - 12) {
        popoverCategorias.style.left = 'auto';
        popoverCategorias.style.right = '0';
        popoverCategorias.style.transformOrigin = 'top right';
    }

    if (btnPopoverCategoria) {
        btnPopoverCategoria.setAttribute('aria-expanded', 'true');
    }
    if (motionAnimate) {
        try {
            motionAnimate(
                popoverCategorias,
                { opacity: [0, 1], scale: [0.96, 1] },
                { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
            );
        } catch (_) {
            // Fallback CSS directo
        }
    }
}

function cerrarPopoverCategoria() {
    if (!popoverCategorias || !estaPopoverAbierto()) {
        return;
    }
    popoverCategorias.classList.add('hidden');
    if (btnPopoverCategoria) {
        btnPopoverCategoria.setAttribute('aria-expanded', 'false');
    }
}

function inicializarPopoverCategorias() {
    if (!btnPopoverCategoria || !popoverCategorias) {
        return;
    }

    btnPopoverCategoria.addEventListener('click', (e) => {
        e.stopPropagation();
        if (estaPopoverAbierto()) {
            cerrarPopoverCategoria();
        } else {
            abrirPopoverCategoria();
        }
    });

    popoverCategorias.addEventListener('click', (e) => {
        const item = e.target.closest('[data-filtro-categoria]');
        if (!item) {
            return;
        }
        const valor = item.dataset.filtroCategoria || null;
        cerrarPopoverCategoria();
        if (valor === estado.categoria) {
            return;
        }
        estado.categoria = valor;
        sincronizarControlesFiltro(false);
        cargarResumenFinanciero();
    });

    document.addEventListener('click', (e) => {
        if (estaPopoverAbierto() && popoverCategoriaWrap && !popoverCategoriaWrap.contains(e.target)) {
            cerrarPopoverCategoria();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && estaPopoverAbierto()) {
            cerrarPopoverCategoria();
            btnPopoverCategoria.focus();
        }
    });
}

// =========================================================================
// 7. Sincronización de filtros, búsqueda instantánea y carga /api/finanzas/resumen
// =========================================================================
function contarFiltrosActivos() {
    let total = 0;
    if (estado.cuentaId) total++;
    if (estado.categoria) total++;
    if (estado.tipo) total++;
    if (estado.busqueda) total++;
    return total;
}

function sincronizarControlesFiltro(inmediato = false) {
    botonesPeriodo.forEach((btn) => {
        const activo = btn.dataset.periodo === estado.periodo;
        btn.classList.toggle('is-active', activo);
        btn.setAttribute('aria-pressed', String(activo));
    });
    actualizarIndicadorDeslizante(segmentedPeriodo, inmediato);

    let nombreCuentaActiva = null;
    obtenerTarjetasCuenta().forEach((card) => {
        const activo = Boolean(estado.cuentaId && card.dataset.cuentaId === estado.cuentaId);
        card.classList.toggle('is-active', activo);
        card.setAttribute('aria-pressed', String(activo));
        if (activo) {
            nombreCuentaActiva = card.dataset.cuentaNombre || 'Cuenta seleccionada';
        }
    });

    if (cuentasFiltroEstado) {
        cuentasFiltroEstado.textContent = nombreCuentaActiva ? 'Filtro activo' : 'Clic para filtrar';
        cuentasFiltroEstado.classList.toggle('bg-accent-soft', Boolean(nombreCuentaActiva));
        cuentasFiltroEstado.classList.toggle('text-accent', Boolean(nombreCuentaActiva));
        cuentasFiltroEstado.classList.toggle('bg-surface-container-high', !nombreCuentaActiva);
        cuentasFiltroEstado.classList.toggle('text-on-surface-variant', !nombreCuentaActiva);
    }

    if (heroFiltroCuentaBadge && heroFiltroCuentaNombre) {
        heroFiltroCuentaBadge.classList.toggle('hidden', !nombreCuentaActiva);
        if (nombreCuentaActiva) {
            heroFiltroCuentaNombre.textContent = nombreCuentaActiva;
        }
    }

    botonesFiltroTipo.forEach((btn) => {
        const valor = btn.dataset.filtroTipo || null;
        const activo = valor === estado.tipo;
        btn.classList.toggle('is-active', activo);
        btn.setAttribute('aria-pressed', String(activo));
    });
    actualizarIndicadorDeslizante(segmentedTipo, inmediato);

    if (selectFiltroCuenta) {
        selectFiltroCuenta.value = estado.cuentaId || '';
        selectFiltroCuenta.classList.toggle('is-active', Boolean(estado.cuentaId));
    }

    if (btnPopoverCategoria && labelFiltroCategoria) {
        const hayCategoria = Boolean(estado.categoria);
        btnPopoverCategoria.classList.toggle('is-active', hayCategoria);
        labelFiltroCategoria.textContent = hayCategoria
            ? metaCategoria(estado.categoria).label
            : 'Categoría';
    }

    obtenerItemsPopoverCategoria().forEach((item) => {
        const valor = item.dataset.filtroCategoria || null;
        const activo = valor === estado.categoria;
        item.classList.toggle('is-active', activo);
        item.setAttribute('aria-pressed', String(activo));
    });

    if (btnResumenVerFiltrados && resumenFiltroRapidoTexto) {
        const partesFiltro = [];
        if (nombreCuentaActiva) {
            partesFiltro.push(nombreCuentaActiva);
        }
        if (estado.categoria) {
            partesFiltro.push(metaCategoria(estado.categoria).label);
        }
        const mostrarRapido = partesFiltro.length > 0;
        btnResumenVerFiltrados.classList.toggle('hidden', !mostrarRapido);
        if (mostrarRapido) {
            resumenFiltroRapidoTexto.textContent = 'Ver movimientos de ' + partesFiltro.join(' · ');
        }
    }

    if (btnLimpiarBusqueda) {
        btnLimpiarBusqueda.classList.toggle('hidden', !estado.busqueda);
    }

    const numActivos = contarFiltrosActivos();
    if (btnLimpiarFiltros) {
        btnLimpiarFiltros.classList.toggle('hidden', numActivos === 0);
    }
    if (badgeFiltrosActivos) {
        badgeFiltrosActivos.textContent = String(numActivos);
    }
}

function actualizarKPIs(resumen) {
    const ingresos = Number(resumen.totalIngresos) || 0;
    const gastos = Number(resumen.totalGastos) || 0;
    const balanceNeto = Number(resumen.balanceNeto) || 0;

    animarImporte(kpiIngresos, ingresos, { startVal: kpiValoresPrevios.ingresos });
    animarImporte(kpiGastos, gastos, { startVal: kpiValoresPrevios.gastos });
    animarImporte(kpiBalanceNeto, balanceNeto, {
        startVal: kpiValoresPrevios.balanceNeto,
        mostrarSignoPositivo: true
    });

    if (kpiBalanceNeto) {
        if (balanceNeto > 0) {
            kpiBalanceNeto.style.color = 'var(--md-positive)';
        } else if (balanceNeto < 0) {
            kpiBalanceNeto.style.color = 'var(--md-negative)';
        } else {
            kpiBalanceNeto.style.color = 'var(--md-on-surface)';
        }
    }

    kpiValoresPrevios.ingresos = ingresos;
    kpiValoresPrevios.gastos = gastos;
    kpiValoresPrevios.balanceNeto = balanceNeto;

    if (resumen.fechaInicio && resumen.fechaFin) {
        if (labelFechaActiva) {
            labelFechaActiva.textContent = formatearRangoEtiqueta(
                resumen.periodo || estado.periodo,
                resumen.fechaInicio,
                resumen.fechaFin
            );
        }
        if (heroPeriodoRango) {
            heroPeriodoRango.textContent = formatearRangoCompleto(resumen.fechaInicio, resumen.fechaFin);
        }
    }
}

function renderizarPulsoGasto(gastosPorCategoria) {
    if (!pulsoBarra || !pulsoLeyenda || !pulsoLider) {
        return;
    }

    pulsoBarra.innerHTML = '';
    pulsoLeyenda.innerHTML = '';

    if (!Array.isArray(gastosPorCategoria) || gastosPorCategoria.length === 0) {
        pulsoLider.innerHTML =
            '<span class="material-symbols-rounded icon-xs text-accent">donut_large</span>'
            + '<span>Sin gastos en este periodo</span>';

        const vacio = document.createElement('p');
        vacio.className = 'text-[11px] text-on-surface-variant';
        vacio.textContent = 'No hay gastos registrados con los filtros actuales.';
        pulsoLeyenda.appendChild(vacio);
        return;
    }

    const lider = gastosPorCategoria[0];
    const liderMeta = metaCategoria(lider.categoria);
    const liderPct = Number(lider.porcentaje || 0).toLocaleString('es-ES', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1
    });
    pulsoLider.innerHTML =
        '<span class="material-symbols-rounded icon-xs icon-filled text-accent">' + escapeHtml(liderMeta.icon) + '</span>'
        + '<span class="font-semibold text-on-surface">' + escapeHtml(liderMeta.label) + '</span>'
        + '<span class="tabular-nums">' + escapeHtml(formatearEuros(lider.total)) + ' (' + escapeHtml(liderPct) + '%)</span>';

    const topCategorias = gastosPorCategoria.slice(0, 6);

    topCategorias.forEach((item) => {
        const meta = metaCategoria(item.categoria);
        const color = colorCategoria(item.categoria);
        const porcentaje = Math.max(0, Number(item.porcentaje) || 0);
        const pctTexto = porcentaje.toLocaleString('es-ES', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 1
        }) + '%';
        const esActiva = estado.categoria === item.categoria;
        const atenuada = Boolean(estado.categoria && !esActiva);

        const seg = document.createElement('button');
        seg.type = 'button';
        seg.className = 'pulse-bar-segment' + (atenuada ? ' is-dimmed' : '');
        seg.style.flexBasis = porcentaje + '%';
        seg.style.flexGrow = String(porcentaje);
        seg.style.backgroundColor = color;
        seg.title = meta.label + ': ' + formatearEuros(item.total) + ' (' + pctTexto + ')';
        seg.setAttribute('aria-label', 'Filtrar por ' + meta.label + ' (' + pctTexto + ')');
        seg.addEventListener('click', () => alternarFiltroCategoria(item.categoria));
        pulsoBarra.appendChild(seg);

        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'm3-chip' + (esActiva ? ' is-active' : '');
        pill.setAttribute('aria-pressed', String(esActiva));
        pill.innerHTML =
            '<span class="inline-block h-2 w-2 rounded-full shrink-0" style="background-color:' + color + ';"></span>'
            + '<span>' + escapeHtml(meta.label) + '</span>'
            + '<span class="tabular-nums font-semibold">' + escapeHtml(pctTexto) + '</span>';
        pill.title = formatearEuros(item.total) + ' · ' + item.cantidad + (item.cantidad === 1 ? ' movimiento' : ' movimientos');
        pill.addEventListener('click', () => alternarFiltroCategoria(item.categoria));
        pulsoLeyenda.appendChild(pill);
    });
}

function firmaTransaccion(tx) {
    return [tx.concepto, tx.importe, tx.tipo, tx.categoria, tx.cuentaId, tx.cuentaNombre, tx.fecha].join('|');
}

function rellenarNodoTransaccion(article, tx) {
    const esTransferencia = tx.tipo === 'TRANSFERENCIA';
    const meta = esTransferencia
        ? { icon: 'swap_horiz', label: 'Transferencia' }
        : metaCategoria(tx.categoria);
    const esIngreso = tx.tipo === 'INGRESO';
    const esTransferenciaEntrada = esTransferencia
        && typeof tx.concepto === 'string'
        && tx.concepto.startsWith('Transferencia desde');
    const colorImporte = esTransferencia
        ? 'var(--md-accent)'
        : (esIngreso ? 'var(--md-positive)' : 'var(--md-negative)');
    const signo = esIngreso || esTransferenciaEntrada ? '+' : '−';
    const idSeguro = escapeHtml(tx.id);
    const conceptoSeguro = escapeHtml(tx.concepto);
    const botonEditarHtml = esTransferencia
        ? ''
        : '    <button type="button" class="btn-tx-action" data-editar-tx-id="' + idSeguro + '" aria-label="Editar movimiento ' + conceptoSeguro + '" title="Editar movimiento">'
            + '      <span class="material-symbols-rounded icon-xs">edit</span>'
            + '    </button>';

    article.dataset.txId = String(tx.id);
    article.dataset.txSig = firmaTransaccion(tx);
    article.innerHTML =
        '<div class="flex items-center gap-3 min-w-0">'
        + '  <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-high border border-outline-variant ' + (esTransferencia ? 'text-accent' : 'text-on-surface') + '">'
        + '    <span class="material-symbols-rounded icon-sm">' + escapeHtml(meta.icon) + '</span>'
        + '  </span>'
        + '  <div class="min-w-0">'
        + '    <p class="truncate text-xs sm:text-sm font-semibold text-on-surface">' + conceptoSeguro + '</p>'
        + '    <div class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-on-surface-variant">'
        + '      <span>' + escapeHtml(tx.cuentaNombre || 'Cuenta') + '</span>'
        + '      <span aria-hidden="true">·</span>'
        + '      <span class="tabular-nums">' + escapeHtml(formatearFechaHora(tx.fecha)) + '</span>'
        + '    </div>'
        + '  </div>'
        + '</div>'
        + '<div class="flex items-center gap-2 shrink-0">'
        + '  <span class="hidden md:inline-flex items-center rounded-full bg-surface-container-high border border-outline-variant px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant">'
        +      escapeHtml(meta.label)
        + '  </span>'
        + '  <p class="text-xs sm:text-sm font-bold tabular-nums" style="color:' + colorImporte + ';">'
        +      signo + escapeHtml(FORMATEADOR_NUM.format(Math.abs(Number(tx.importe) || 0))) + ' €'
        + '  </p>'
        + '  <div class="tx-row-actions">'
        +      botonEditarHtml
        + '    <button type="button" class="btn-tx-action btn-tx-delete" data-eliminar-tx-id="' + idSeguro + '" aria-label="Eliminar movimiento ' + conceptoSeguro + '" title="' + (esTransferencia ? 'Eliminar transferencia (revierte ambas cuentas)' : 'Eliminar movimiento') + '">'
        + '      <span class="material-symbols-rounded icon-xs">delete_outline</span>'
        + '    </button>'
        + '  </div>'
        + '</div>';
}

function crearNodoTransaccion(tx) {
    const article = document.createElement('article');
    article.className = 'tx-row';
    rellenarNodoTransaccion(article, tx);
    return article;
}

function renderizarTransacciones(transacciones) {
    if (!listaTransacciones) {
        return;
    }
    const lista = Array.isArray(transacciones) ? transacciones : [];

    if (feedContador) {
        feedContador.textContent = lista.length + (lista.length === 1 ? ' movimiento' : ' movimientos');
    }

    if (lista.length === 0) {
        while (listaTransacciones.firstChild) {
            listaTransacciones.removeChild(listaTransacciones.firstChild);
        }
        if (feedVacio) {
            feedVacio.classList.remove('hidden');
        }
        if (feedVacioSubtitulo) {
            if (estado.busqueda) {
                feedVacioSubtitulo.textContent = 'No hay resultados para "' + estado.busqueda + '" en este periodo.';
            } else if (contarFiltrosActivos() > 0) {
                feedVacioSubtitulo.textContent = 'Ningún movimiento coincide con los filtros seleccionados.';
            } else {
                feedVacioSubtitulo.textContent = 'No hay movimientos registrados en este periodo.';
            }
        }
        return;
    }

    if (feedVacio) {
        feedVacio.classList.add('hidden');
    }

    // Reconciliación por data-tx-id con actualización in-place si cambió algún campo
    const existentes = new Map();
    Array.from(listaTransacciones.children).forEach((child) => {
        if (child.dataset && child.dataset.txId) {
            existentes.set(child.dataset.txId, child);
        }
    });

    const nuevosIds = new Set(lista.map((t) => String(t.id)));

    Array.from(listaTransacciones.children).forEach((child) => {
        const id = child.dataset ? child.dataset.txId : null;
        if (!id || !nuevosIds.has(id)) {
            child.remove();
        }
    });

    lista.forEach((tx, index) => {
        const id = String(tx.id);
        let nodo = existentes.get(id);
        if (!nodo) {
            nodo = crearNodoTransaccion(tx);
        } else if (nodo.dataset.txSig !== firmaTransaccion(tx)) {
            rellenarNodoTransaccion(nodo, tx);
        }
        const actualEnPosicion = listaTransacciones.children[index];
        if (actualEnPosicion !== nodo) {
            listaTransacciones.insertBefore(nodo, actualEnPosicion || null);
        }
    });
}

function aplicarBusquedaYRenderizar() {
    const query = normalizarTexto(estado.busqueda);
    if (!query) {
        renderizarTransacciones(transaccionesPeriodoActual);
        return;
    }
    const filtradas = transaccionesPeriodoActual.filter((tx) => {
        const concepto = normalizarTexto(tx.concepto);
        const cuenta = normalizarTexto(tx.cuentaNombre);
        const categoria = normalizarTexto(metaCategoria(tx.categoria).label);
        return concepto.includes(query) || cuenta.includes(query) || categoria.includes(query);
    });
    renderizarTransacciones(filtradas);
}

function alternarFiltroCategoria(categoria) {
    estado.categoria = (estado.categoria === categoria) ? null : categoria;
    sincronizarControlesFiltro(false);
    cargarResumenFinanciero();
}

async function copiarTextoPortapapeles(texto) {
    if (!texto) {
        return false;
    }
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(texto);
            return true;
        }
    } catch (_) {
        // Fallback manual si el contexto no permite Clipboard API
    }
    try {
        const area = document.createElement('textarea');
        area.value = texto;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return ok;
    } catch (_) {
        return false;
    }
}

function crearHtmlTarjetaCuenta(c) {
    const idEsc = escapeHtml(c.id);
    const nombreEsc = escapeHtml(c.nombre);
    const tipoStr = String(c.tipo || 'PERSONAL');
    const esConjunta = tipoStr === 'CONJUNTA';
    const saldoFmt = FORMATEADOR_NUM.format(Number(c.saldo) || 0);
    const activo = Boolean(estado.cuentaId && String(c.id) === String(estado.cuentaId));
    const botonAccion = c.esPropietario
        ? '<button type="button" class="btn-eliminar-cuenta"'
            + ' data-eliminar-cuenta-id="' + idEsc + '"'
            + ' data-eliminar-cuenta-nombre="' + nombreEsc + '"'
            + ' aria-label="Eliminar cuenta ' + nombreEsc + '"'
            + ' title="Eliminar cuenta">'
            + '<span class="material-symbols-rounded icon-sm">delete_outline</span>'
            + '</button>'
        : '<button type="button" class="btn-eliminar-cuenta btn-salir-cuenta"'
            + ' data-salir-cuenta-id="' + idEsc + '"'
            + ' data-salir-cuenta-nombre="' + nombreEsc + '"'
            + ' aria-label="Salir de la cuenta ' + nombreEsc + '"'
            + ' title="Salir de la cuenta conjunta">'
            + '<span class="material-symbols-rounded icon-sm">logout</span>'
            + '</button>';

    let filaConjunta = '';
    if (c.codigoInvitacion) {
        const codigoEsc = escapeHtml(c.codigoInvitacion);
        const participantes = Array.isArray(c.participantes) && c.participantes.length > 0
            ? '<span class="joint-participants">'
                + '<span class="material-symbols-rounded icon-xs">groups</span>'
                + '<span class="truncate">' + escapeHtml(c.participantes.join(', ')) + '</span>'
                + '</span>'
            : '';
        filaConjunta =
            '<div class="account-joint-row">'
            + '<button type="button" class="joint-code-badge"'
            + ' data-copiar-codigo="' + codigoEsc + '"'
            + ' aria-label="Copiar código ' + codigoEsc + '"'
            + ' title="Copiar código de invitación">'
            + '<span class="material-symbols-rounded icon-xs">key</span>'
            + '<span class="tabular-nums">' + codigoEsc + '</span>'
            + '<span class="material-symbols-rounded icon-xs joint-code-copy">content_copy</span>'
            + '</button>'
            + participantes
            + '</div>';
    }

    return '<div role="button" tabindex="0"'
        + ' class="account-wallet-card' + (activo ? ' is-active' : '') + '"'
        + ' data-cuenta-id="' + idEsc + '"'
        + ' data-cuenta-nombre="' + nombreEsc + '"'
        + ' data-cuenta-tipo="' + escapeHtml(tipoStr) + '"'
        + ' aria-pressed="' + String(activo) + '">'
        + '<div class="flex items-center justify-between gap-2.5">'
        + '<div class="flex items-center gap-2.5 min-w-0">'
        + '<span class="account-icon-wrap inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container border border-outline-variant text-on-surface">'
        + '<span class="material-symbols-rounded icon-sm">' + (esConjunta ? 'group' : 'person') + '</span>'
        + '</span>'
        + '<div class="min-w-0">'
        + '<p class="truncate text-xs font-semibold text-on-surface">' + nombreEsc + '</p>'
        + '<p class="text-[11px] text-on-surface-variant">' + escapeHtml(tipoStr) + '</p>'
        + '</div>'
        + '</div>'
        + '<div class="flex items-center gap-1.5 shrink-0">'
        + '<p class="text-sm font-bold tracking-tight tabular-nums text-on-surface" data-cuenta-saldo>'
        + saldoFmt + ' €</p>'
        + botonAccion
        + '</div>'
        + '</div>'
        + filaConjunta
        + '</div>';
}

function sincronizarSelectCuentas(cuentas) {
    const opcionesHtml = cuentas.map((c) => (
        '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.nombre) + '</option>'
    )).join('');

    const selectCuenta = document.getElementById('transaccion-cuenta');
    if (selectCuenta) {
        const valorPrevio = selectCuenta.value;
        selectCuenta.innerHTML = opcionesHtml;
        if (valorPrevio && cuentas.some((c) => String(c.id) === String(valorPrevio))) {
            selectCuenta.value = valorPrevio;
        }
    }

    if (selectFiltroCuenta) {
        selectFiltroCuenta.innerHTML = '<option value="">Todas las cuentas</option>' + opcionesHtml;
        selectFiltroCuenta.value = estado.cuentaId || '';
    }

    const selectOrigen = document.getElementById('transferencia-origen');
    const selectDestino = document.getElementById('transferencia-destino');
    if (selectOrigen && selectDestino) {
        const origenPrevio = selectOrigen.value;
        const destinoPrevio = selectDestino.value;
        selectOrigen.innerHTML = opcionesHtml;
        selectDestino.innerHTML = opcionesHtml;
        if (origenPrevio && cuentas.some((c) => String(c.id) === String(origenPrevio))) {
            selectOrigen.value = origenPrevio;
        }
        if (destinoPrevio && cuentas.some((c) => String(c.id) === String(destinoPrevio)) && destinoPrevio !== selectOrigen.value) {
            selectDestino.value = destinoPrevio;
        } else if (cuentas.length >= 2) {
            const otra = cuentas.find((c) => String(c.id) !== String(selectOrigen.value));
            if (otra) {
                selectDestino.value = String(otra.id);
            }
        }
    }

    const sinCuentas = cuentas.length === 0;
    document.querySelectorAll('[data-abrir-transaccion]').forEach((btn) => {
        btn.disabled = sinCuentas;
    });
    const btnTransferir = document.getElementById('btn-nueva-transferencia');
    if (btnTransferir) {
        btnTransferir.disabled = cuentas.length < 2;
    }
    const btnGastoHoy = document.getElementById('btn-registrar-gasto-hoy');
    if (btnGastoHoy) {
        btnGastoHoy.disabled = sinCuentas;
    }
}

function calcularFirmaCuentas(cuentas) {
    return cuentas.map((c) => [
        c.id,
        c.nombre,
        c.tipo,
        Number(c.saldo || 0).toFixed(2),
        c.codigoInvitacion || '',
        c.esPropietario ? '1' : '0',
        Array.isArray(c.participantes) ? c.participantes.join('|') : ''
    ].join(':')).join(';');
}

async function refrescarCuentasEnVivo(opciones = {}) {
    const { silencioso = false } = opciones;
    try {
        if (cuentasSyncIndicador && !silencioso) {
            cuentasSyncIndicador.classList.remove('hidden');
        }
        const response = await fetch('/api/finanzas/cuentas', {
            headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
            return { cambioDetectado: false, cuentas: cuentasActuales };
        }
        const cuentas = await response.json();
        if (!Array.isArray(cuentas)) {
            return { cambioDetectado: false, cuentas: cuentasActuales };
        }

        const nuevaFirma = calcularFirmaCuentas(cuentas);
        const cambioDetectado = firmaCuentasActual !== null && nuevaFirma !== firmaCuentasActual;
        firmaCuentasActual = nuevaFirma;
        cuentasActuales = cuentas;
        hayCuentasConjuntas = cuentas.some((c) => c.tipo === 'CONJUNTA');

        if (cuentasSyncIndicador) {
            cuentasSyncIndicador.classList.toggle('hidden', !hayCuentasConjuntas);
        }

        const saldoTotal = cuentas.reduce((acc, c) => acc + (Number(c.saldo) || 0), 0);
        if (kpiSaldoTotal) {
            animarImporte(kpiSaldoTotal, saldoTotal, {
                startVal: kpiValoresPrevios.saldoTotal,
                duration: silencioso ? 0.35 : 0.55
            });
            kpiValoresPrevios.saldoTotal = saldoTotal;
            kpiSaldoTotal.dataset.valor = String(saldoTotal);
        }

        if (cuentasContador) {
            cuentasContador.textContent = String(cuentas.length);
        }

        if (cuentasVacioEl && listaCuentasEl) {
            const vacio = cuentas.length === 0;
            cuentasVacioEl.classList.toggle('hidden', !vacio);
            listaCuentasEl.classList.toggle('hidden', vacio);
            if (!vacio) {
                listaCuentasEl.innerHTML = cuentas.map(crearHtmlTarjetaCuenta).join('');
            } else {
                listaCuentasEl.innerHTML = '';
            }
        }

        sincronizarSelectCuentas(cuentas);

        if (estado.cuentaId && !cuentas.some((c) => String(c.id) === String(estado.cuentaId))) {
            estado.cuentaId = null;
        }
        sincronizarControlesFiltro(true);

        return { cambioDetectado, cuentas };
    } catch (_) {
        return { cambioDetectado: false, cuentas: cuentasActuales };
    }
}

function inicializarSincronizacionCuentasConjuntas() {
    let ultimoSyncMs = 0;

    async function sincronizarSiProcede() {
        if (!hayCuentasConjuntas || document.hidden) {
            return;
        }
        if (document.querySelector('dialog[open]')) {
            return;
        }
        const ahora = Date.now();
        if (ahora - ultimoSyncMs < 5000) {
            return;
        }
        ultimoSyncMs = ahora;

        const { cambioDetectado } = await refrescarCuentasEnVivo({ silencioso: true });
        if (cambioDetectado) {
            cargarResumenFinanciero();
        }
    }

    window.setInterval(sincronizarSiProcede, 15000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            sincronizarSiProcede();
        }
    });
    window.addEventListener('focus', sincronizarSiProcede);
}

async function cargarResumenFinanciero() {
    if (resumenAbortController) {
        resumenAbortController.abort();
    }
    const controller = new AbortController();
    resumenAbortController = controller;

    if (dashboardBento) {
        dashboardBento.classList.add('is-loading');
    }

    const params = new URLSearchParams({
        periodo: estado.periodo,
        fecha: estado.fecha
    });
    if (estado.cuentaId) {
        params.set('cuentaId', estado.cuentaId);
    }
    if (estado.categoria) {
        params.set('categoria', estado.categoria);
    }
    if (estado.tipo) {
        params.set('tipo', estado.tipo);
    }

    try {
        const response = await fetch('/api/finanzas/resumen?' + params.toString(), {
            headers: { Accept: 'application/json' },
            signal: controller.signal
        });

        if (response.status === 401) {
            mostrarToast('Tu sesión ha expirado. Recarga la página para volver a iniciar sesión.', 'error', 5000);
            return;
        }

        if (!response.ok) {
            let mensajeError = 'No se pudo actualizar el resumen financiero.';
            try {
                const errBody = await response.json();
                if (errBody && errBody.message) {
                    mensajeError = errBody.message;
                }
            } catch (_) {
                // Ignorar si no es JSON
            }
            mostrarToast(mensajeError, 'error', 4500);
            return;
        }

        const resumen = await response.json();
        transaccionesPeriodoActual = Array.isArray(resumen.transacciones) ? resumen.transacciones : [];
        movimientosHoyActual = typeof resumen.movimientosHoy === 'number'
            ? resumen.movimientosHoy
            : Number(resumen.movimientosHoy) || 0;

        if (tabMovimientosCount) {
            tabMovimientosCount.textContent = String(transaccionesPeriodoActual.length);
        }
        if (resumenMovimientosCount) {
            resumenMovimientosCount.textContent = String(transaccionesPeriodoActual.length);
        }

        actualizarKPIs(resumen);
        renderizarPulsoGasto(resumen.gastosPorCategoria);
        updateCharts(resumen, estado.categoria);
        aplicarBusquedaYRenderizar();
        actualizarEstadoRecordatorioNocturno();
    } catch (err) {
        if (err && err.name === 'AbortError') {
            return;
        }
        mostrarToast('Error de conexión al consultar el resumen financiero.', 'error', 4500);
    } finally {
        if (resumenAbortController === controller) {
            resumenAbortController = null;
            if (dashboardBento) {
                dashboardBento.classList.remove('is-loading');
            }
        }
    }
}

function inicializarEventosFiltros() {
    botonesVistaPrincipal.forEach((btn) => {
        btn.addEventListener('click', () => {
            const vista = btn.dataset.vistaPrincipal;
            if (!vista || vista === vistaPrincipalActiva) {
                return;
            }
            cambiarVistaPrincipal(vista, false);
        });
    });

    if (btnVerMovimientosPeriodo) {
        btnVerMovimientosPeriodo.addEventListener('click', () => {
            cambiarVistaPrincipal('movimientos', false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    if (btnResumenVerFiltrados) {
        btnResumenVerFiltrados.addEventListener('click', () => {
            cambiarVistaPrincipal('movimientos', false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    if (selectFiltroCuenta) {
        selectFiltroCuenta.addEventListener('change', () => {
            const valor = selectFiltroCuenta.value || null;
            if (valor === estado.cuentaId) {
                return;
            }
            estado.cuentaId = valor;
            sincronizarControlesFiltro(false);
            cargarResumenFinanciero();
        });
    }

    botonesPeriodo.forEach((btn) => {
        btn.addEventListener('click', () => {
            const nuevoPeriodo = btn.dataset.periodo;
            if (!nuevoPeriodo || nuevoPeriodo === estado.periodo) {
                return;
            }
            estado.periodo = nuevoPeriodo;
            sincronizarControlesFiltro(false);
            actualizarEtiquetaFechaLocal();
            actualizarEstadoBotonSiguiente();
            cargarResumenFinanciero();
        });
    });

    if (listaCuentasEl) {
        const alternarCuenta = (card) => {
            const cuentaId = card ? card.dataset.cuentaId : null;
            if (!cuentaId) {
                return;
            }
            estado.cuentaId = (estado.cuentaId === cuentaId) ? null : cuentaId;
            sincronizarControlesFiltro(false);
            cargarResumenFinanciero();
        };

        listaCuentasEl.addEventListener('click', async (e) => {
            const btnCopiar = e.target.closest('[data-copiar-codigo]');
            if (btnCopiar) {
                e.stopPropagation();
                const codigo = btnCopiar.dataset.copiarCodigo;
                const copiado = await copiarTextoPortapapeles(codigo);
                mostrarToast(
                    copiado
                        ? 'Código ' + codigo + ' copiado al portapapeles.'
                        : 'No se pudo copiar el código automáticamente.',
                    copiado ? 'success' : 'error',
                    3000
                );
                return;
            }

            const btnEliminar = e.target.closest('[data-eliminar-cuenta-id]');
            if (btnEliminar) {
                e.stopPropagation();
                abrirModalEliminarCuenta(btnEliminar.dataset.eliminarCuentaId, btnEliminar.dataset.eliminarCuentaNombre);
                return;
            }

            const btnSalir = e.target.closest('[data-salir-cuenta-id]');
            if (btnSalir) {
                e.stopPropagation();
                abrirModalSalirCuenta(btnSalir.dataset.salirCuentaId, btnSalir.dataset.salirCuentaNombre);
                return;
            }

            const card = e.target.closest('[data-cuenta-id]');
            if (card) {
                alternarCuenta(card);
            }
        });

        listaCuentasEl.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') {
                return;
            }
            if (e.target.closest('button')) {
                return;
            }
            const card = e.target.closest('[data-cuenta-id]');
            if (card) {
                e.preventDefault();
                alternarCuenta(card);
            }
        });
    }

    botonesFiltroTipo.forEach((btn) => {
        btn.addEventListener('click', () => {
            const valor = btn.dataset.filtroTipo || null;
            if (valor === estado.tipo) {
                return;
            }
            estado.tipo = valor;
            sincronizarControlesFiltro(false);
            cargarResumenFinanciero();
        });
    });

    if (inputBuscarConcepto) {
        inputBuscarConcepto.addEventListener('input', () => {
            estado.busqueda = inputBuscarConcepto.value.trim();
            sincronizarControlesFiltro(true);
            aplicarBusquedaYRenderizar();
        });
    }

    if (btnLimpiarBusqueda) {
        btnLimpiarBusqueda.addEventListener('click', () => {
            estado.busqueda = '';
            if (inputBuscarConcepto) {
                inputBuscarConcepto.value = '';
                inputBuscarConcepto.focus();
            }
            sincronizarControlesFiltro(true);
            aplicarBusquedaYRenderizar();
        });
    }

    if (btnLimpiarFiltros) {
        btnLimpiarFiltros.addEventListener('click', () => {
            const requiereRecargaServidor = Boolean(estado.cuentaId || estado.categoria || estado.tipo);
            estado.cuentaId = null;
            estado.categoria = null;
            estado.tipo = null;
            estado.busqueda = '';
            if (inputBuscarConcepto) {
                inputBuscarConcepto.value = '';
            }
            sincronizarControlesFiltro(false);
            if (requiereRecargaServidor) {
                cargarResumenFinanciero();
            } else {
                aplicarBusquedaYRenderizar();
            }
        });
    }
}

// =========================================================================
// 8. Modales (Cuentas, CRUD Transacciones con Distortion Wave e IA)
// =========================================================================
function inicializarModalesYCategorizacionIA() {
    const modalCuenta = document.getElementById('modal-cuenta');
    const modalEliminarCuenta = document.getElementById('modal-eliminar-cuenta');
    const formEliminarCuenta = document.getElementById('form-eliminar-cuenta');
    const labelEliminarCuentaNombre = document.getElementById('eliminar-cuenta-nombre');

    const modalTransaccion = document.getElementById('modal-transaccion');
    const modalTransaccionInner = document.getElementById('modal-transaccion-inner');
    const formTransaccion = document.getElementById('form-transaccion');
    const modalTransaccionTitulo = document.getElementById('modal-transaccion-titulo');
    const modalTransaccionSubtitulo = document.getElementById('modal-transaccion-subtitulo');
    const btnSubmitTransaccion = document.getElementById('btn-submit-transaccion');

    const transaccionConfirmacion = document.getElementById('transaccion-confirmacion');
    const txConfirmBadge = document.getElementById('tx-confirm-badge');
    const txConfirmIconCat = document.getElementById('tx-confirm-icon-cat');
    const txConfirmTitulo = document.getElementById('tx-confirm-titulo');
    const txConfirmConcepto = document.getElementById('tx-confirm-concepto');
    const txConfirmImporte = document.getElementById('tx-confirm-importe');
    const txConfirmMeta = document.getElementById('tx-confirm-meta');

    const modalEliminarTx = document.getElementById('modal-eliminar-transaccion');
    const labelEliminarTxConcepto = document.getElementById('eliminar-tx-concepto');
    const labelEliminarTxImporte = document.getElementById('eliminar-tx-importe');
    const labelEliminarTxCuenta = document.getElementById('eliminar-tx-cuenta');
    const btnConfirmarEliminarTx = document.getElementById('btn-confirmar-eliminar-tx');

    const btnNuevaCuenta = document.getElementById('btn-nueva-cuenta');
    const botonesAbrirTransaccion = Array.from(document.querySelectorAll('[data-abrir-transaccion]'));

    const modalUnirseCuenta = document.getElementById('modal-unirse-cuenta');
    const formUnirseCuenta = document.getElementById('form-unirse-cuenta');
    const inputUnirseCodigo = document.getElementById('unirse-codigo');
    const labelUnirseError = document.getElementById('unirse-error');
    const btnConfirmarUnirse = document.getElementById('btn-confirmar-unirse');
    const botonesAbrirUnirse = Array.from(document.querySelectorAll('[data-abrir-unirse-cuenta]'));

    const modalSalirCuenta = document.getElementById('modal-salir-cuenta');
    const labelSalirCuentaNombre = document.getElementById('salir-cuenta-nombre');
    const btnConfirmarSalirCuenta = document.getElementById('btn-confirmar-salir-cuenta');

    const inputTipo = document.getElementById('transaccion-tipo');
    const selectCuenta = document.getElementById('transaccion-cuenta');
    const inputImporte = document.getElementById('transaccion-importe');
    const conceptoWrap = document.getElementById('transaccion-concepto-wrap');
    const inputConcepto = document.getElementById('transaccion-concepto');
    const fechaWrap = document.getElementById('transaccion-fecha-wrap');
    const inputFecha = document.getElementById('transaccion-fecha');
    const fechaAviso = document.getElementById('transaccion-fecha-aviso');
    const fechaAvisoTexto = document.getElementById('transaccion-fecha-aviso-texto');
    const programarBloque = document.getElementById('transaccion-programar-bloque');
    const programarToggle = document.getElementById('transaccion-programar-toggle');
    const programarCampos = document.getElementById('transaccion-programar-campos');
    const progFrecuencia = document.getElementById('prog-frecuencia');
    const progDiaMesWrap = document.getElementById('prog-dia-mes-wrap');
    const progDiaMes = document.getElementById('prog-dia-mes');
    const progDiaSemanaWrap = document.getElementById('prog-dia-semana-wrap');
    const progDiaSemana = document.getElementById('prog-dia-semana');
    const progMesWrap = document.getElementById('prog-mes-wrap');
    const progMes = document.getElementById('prog-mes');
    const progResumenCopia = document.getElementById('prog-resumen-copia');
    const inputCategoria = document.getElementById('transaccion-categoria');
    const modalCategoriaChipsWrap = document.getElementById('modal-categoria-chips');
    const botonesModalTipo = Array.from(document.querySelectorAll('[data-modal-tipo]'));
    const obtenerChipsModalCategoria = () => (
        modalCategoriaChipsWrap
            ? Array.from(modalCategoriaChipsWrap.querySelectorAll('[data-modal-categoria]'))
            : []
    );

    const btnAbrirProgramadas = document.getElementById('btn-abrir-programadas');
    const programadasBadge = document.getElementById('programadas-badge');
    const modalProgramadas = document.getElementById('modal-programadas');
    const listaProgramadas = document.getElementById('lista-programadas');
    const programadasVacio = document.getElementById('programadas-vacio');
    const btnNuevaProgramadaDesdeModal = document.getElementById('btn-nueva-programada-desde-modal');

    const btnSugerirCategoria = document.getElementById('btn-sugerir-categoria');
    const btnSugerirTexto = document.getElementById('btn-sugerir-categoria-texto');
    const iaCategoriaFeedback = document.getElementById('ia-categoria-feedback');

    const FEEDBACK_BASE_CLASS = 'mt-2.5 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed';
    let categoriaAbortController = null;
    let transaccionEditandoId = null;
    let fechaOriginalEdicion = null;
    let transaccionEliminando = null;
    let cuentaSaliendoId = null;
    let enviandoTransaccion = false;
    let cancelarOndaActiva = null;
    let confirmacionCloseTimer = null;
    let refrescoPendienteAlCerrar = false;
    let refrescoProgramadasPendiente = false;

    // Cierre común de todos los <dialog> por botón [data-close-dialog] y clic en backdrop
    document.querySelectorAll('dialog.lamna-dialog').forEach((dialog) => {
        dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
            btn.addEventListener('click', () => dialog.close());
        });
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) {
                dialog.close();
            }
        });
    });

    if (btnNuevaCuenta && modalCuenta) {
        btnNuevaCuenta.addEventListener('click', () => modalCuenta.showModal());
    }

    // Modal de eliminación segura de cuenta (conectado por delegación desde #lista-cuentas)
    abrirModalEliminarCuenta = (id, nombre) => {
        if (!modalEliminarCuenta || !formEliminarCuenta || !id) {
            return;
        }
        formEliminarCuenta.setAttribute('action', '/cuentas/' + encodeURIComponent(id) + '/eliminar');
        if (labelEliminarCuentaNombre) {
            labelEliminarCuentaNombre.textContent = nombre || 'esta cuenta';
        }
        modalEliminarCuenta.showModal();
    };

    // Modal para salir de una cuenta conjunta (solo miembros invitados)
    abrirModalSalirCuenta = (id, nombre) => {
        if (!modalSalirCuenta || !id) {
            return;
        }
        cuentaSaliendoId = id;
        if (labelSalirCuentaNombre) {
            labelSalirCuentaNombre.textContent = nombre || 'esta cuenta';
        }
        modalSalirCuenta.showModal();
    };

    if (btnConfirmarSalirCuenta && modalSalirCuenta) {
        btnConfirmarSalirCuenta.addEventListener('click', async () => {
            if (!cuentaSaliendoId) {
                return;
            }
            const idObjetivo = cuentaSaliendoId;
            btnConfirmarSalirCuenta.disabled = true;
            try {
                const response = await fetch('/api/finanzas/cuentas/' + encodeURIComponent(idObjetivo) + '/salir', {
                    method: 'POST',
                    headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
                });
                if (!response.ok) {
                    let msg = 'No se pudo salir de la cuenta conjunta.';
                    try {
                        const err = await response.json();
                        if (err && err.message) msg = err.message;
                    } catch (_) { /* ignorar */ }
                    mostrarToast(msg, 'error', 4500);
                    return;
                }
                if (estado.cuentaId === idObjetivo) {
                    estado.cuentaId = null;
                }
                modalSalirCuenta.close();
                cuentaSaliendoId = null;
                await refrescarCuentasEnVivo();
                cargarResumenFinanciero();
                mostrarToast('Has salido de la cuenta conjunta.', 'info', 3500);
            } catch (_) {
                mostrarToast('Error de conexión al salir de la cuenta conjunta.', 'error', 4500);
            } finally {
                btnConfirmarSalirCuenta.disabled = false;
            }
        });
    }

    // Modal para unirse a una cuenta conjunta con código LMN-XXXXXX
    botonesAbrirUnirse.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!modalUnirseCuenta) {
                return;
            }
            if (inputUnirseCodigo) {
                inputUnirseCodigo.value = '';
            }
            if (labelUnirseError) {
                labelUnirseError.textContent = '';
                labelUnirseError.classList.add('hidden');
            }
            modalUnirseCuenta.showModal();
            if (inputUnirseCodigo) {
                inputUnirseCodigo.focus();
            }
        });
    });

    if (formUnirseCuenta && modalUnirseCuenta) {
        formUnirseCuenta.addEventListener('submit', async (e) => {
            e.preventDefault();
            const codigo = inputUnirseCodigo ? inputUnirseCodigo.value.trim() : '';
            if (!codigo) {
                if (labelUnirseError) {
                    labelUnirseError.textContent = 'Introduce un código de invitación (ej. LMN-8F3K2P).';
                    labelUnirseError.classList.remove('hidden');
                }
                return;
            }
            if (labelUnirseError) {
                labelUnirseError.textContent = '';
                labelUnirseError.classList.add('hidden');
            }
            if (btnConfirmarUnirse) btnConfirmarUnirse.disabled = true;

            try {
                const response = await fetch('/api/finanzas/cuentas/unirse', {
                    method: 'POST',
                    headers: obtenerCabecerasCsrf({
                        'Content-Type': 'application/json',
                        Accept: 'application/json'
                    }),
                    body: JSON.stringify({ codigo })
                });

                if (!response.ok) {
                    let msg = 'No se pudo vincular la cuenta conjunta.';
                    try {
                        const err = await response.json();
                        if (err && err.message) msg = err.message;
                    } catch (_) { /* ignorar */ }
                    if (labelUnirseError) {
                        labelUnirseError.textContent = msg;
                        labelUnirseError.classList.remove('hidden');
                    }
                    return;
                }

                const cuentaUnida = await response.json();
                const cerrarYRefrescar = async () => {
                    if (modalUnirseCuenta.open) {
                        modalUnirseCuenta.close();
                    }
                    await refrescarCuentasEnVivo();
                    cargarResumenFinanciero();
                    mostrarToast(
                        'Te has unido a la cuenta conjunta «' + (cuentaUnida.nombre || 'Conjunta') + '».',
                        'success',
                        4000
                    );
                };

                try {
                    triggerDistortionWave({
                        container: modalUnirseCuenta,
                        originButton: btnConfirmarUnirse,
                        onComplete: () => { cerrarYRefrescar(); }
                    });
                } catch (_) {
                    await cerrarYRefrescar();
                }
            } catch (_) {
                if (labelUnirseError) {
                    labelUnirseError.textContent = 'Error de conexión al vincular la cuenta.';
                    labelUnirseError.classList.remove('hidden');
                }
            } finally {
                if (btnConfirmarUnirse) btnConfirmarUnirse.disabled = false;
            }
        });
    }

    function seleccionarTipoModal(tipo) {
        const valor = (tipo === 'INGRESO') ? 'INGRESO' : 'GASTO';
        if (inputTipo) {
            inputTipo.value = valor;
        }
        botonesModalTipo.forEach((btn) => {
            const activo = btn.dataset.modalTipo === valor;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });
    }

    function seleccionarCategoriaModal(categoria, animarBrillo) {
        const chips = obtenerChipsModalCategoria();
        const claveObjetivo = String(categoria || 'OTROS').toUpperCase();
        const chipObjetivo = chips.find((c) => c.dataset.modalCategoria === claveObjetivo)
            || chips.find((c) => c.dataset.modalCategoria === 'OTROS');
        if (!chipObjetivo) {
            return false;
        }
        const categoriaFinal = chipObjetivo.dataset.modalCategoria;
        if (inputCategoria) {
            inputCategoria.value = categoriaFinal;
        }
        chips.forEach((chip) => {
            const activo = chip === chipObjetivo;
            chip.classList.toggle('is-active', activo);
            chip.setAttribute('aria-pressed', String(activo));
            chip.classList.remove('chip-ai-highlight');
        });
        if (animarBrillo) {
            void chipObjetivo.offsetWidth;
            chipObjetivo.classList.add('chip-ai-highlight');
            chipObjetivo.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return true;
    }

    sincronizarChipsCategoriaModal = () => {
        const valorActual = inputCategoria ? inputCategoria.value : 'OTROS';
        seleccionarCategoriaModal(valorActual || 'OTROS', false);
    };

    function resetearFeedbackCategoria() {
        if (categoriaAbortController) {
            categoriaAbortController.abort();
            categoriaAbortController = null;
        }
        if (btnSugerirCategoria) {
            btnSugerirCategoria.disabled = false;
        }
        if (btnSugerirTexto) {
            btnSugerirTexto.textContent = 'Sugerir con IA';
        }
        if (iaCategoriaFeedback) {
            iaCategoriaFeedback.className = 'hidden ' + FEEDBACK_BASE_CLASS;
            iaCategoriaFeedback.textContent = '';
        }
    }

    function restaurarVistaFormulario() {
        if (cancelarOndaActiva) {
            cancelarOndaActiva();
            cancelarOndaActiva = null;
        }
        if (confirmacionCloseTimer) {
            window.clearTimeout(confirmacionCloseTimer);
            confirmacionCloseTimer = null;
        }
        enviandoTransaccion = false;
        if (formTransaccion) {
            formTransaccion.classList.remove('hidden');
        }
        if (transaccionConfirmacion) {
            transaccionConfirmacion.classList.add('hidden');
        }
        if (txConfirmBadge) {
            txConfirmBadge.classList.remove('is-confirmed');
        }
        if (btnSubmitTransaccion) {
            btnSubmitTransaccion.disabled = false;
            btnSubmitTransaccion.textContent = transaccionEditandoId ? 'Guardar cambios' : 'Registrar';
        }
    }

    function configurarModoModalTransaccion(esEdicion) {
        if (modalTransaccionTitulo) {
            modalTransaccionTitulo.textContent = esEdicion ? 'Editar movimiento' : 'Nueva transacción';
        }
        if (modalTransaccionSubtitulo) {
            modalTransaccionSubtitulo.textContent = esEdicion
                ? 'El saldo de la cuenta se recalculará automáticamente'
                : 'Registra y categoriza en segundos';
        }
        if (btnSubmitTransaccion) {
            btnSubmitTransaccion.textContent = esEdicion ? 'Guardar cambios' : 'Registrar';
        }
    }

    function formatearFechaCortaModal(iso) {
        if (!iso || iso.length < 10) {
            return '';
        }
        const d = parsearFechaISO(iso.substring(0, 10));
        return String(d.getDate()).padStart(2, '0') + ' ' + MESES_CORTOS[d.getMonth()] + ' ' + d.getFullYear();
    }

    function actualizarAvisoFechaModal() {
        if (!fechaAviso || !fechaAvisoTexto || !inputFecha) {
            return;
        }
        const hoyISO = formatearFechaISO(new Date());
        const fechaValor = inputFecha.value || '';
        const esEdicion = Boolean(transaccionEditandoId);

        if (!fechaValor) {
            fechaAviso.classList.add('hidden');
            return;
        }

        if (!esEdicion && fechaValor !== hoyISO) {
            fechaAvisoTexto.textContent = fechaValor === estado.fecha
                ? 'Se registrará con la fecha del calendario seleccionado'
                : 'Se registrará con fecha ' + formatearFechaCortaModal(fechaValor);
            fechaAviso.classList.remove('hidden');
            return;
        }

        if (esEdicion && fechaOriginalEdicion && fechaValor !== fechaOriginalEdicion) {
            fechaAvisoTexto.textContent = 'Se cambiará la fecha al ' + formatearFechaCortaModal(fechaValor);
            fechaAviso.classList.remove('hidden');
            return;
        }

        fechaAviso.classList.add('hidden');
    }

    function formatearFechaSlash(iso) {
        if (!iso || iso.length < 10) {
            return '';
        }
        const partes = iso.substring(0, 10).split('-');
        if (partes.length !== 3) {
            return iso;
        }
        return partes[2] + '/' + partes[1] + '/' + partes[0];
    }

    function describirFrecuenciaRegla(regla) {
        if (!regla) {
            return '';
        }
        if (regla.frecuencia === 'SEMANAL') {
            const nombreDia = DIAS_SEMANA_ISO[regla.diaEjecucion] || ('Día ' + regla.diaEjecucion);
            return nombreDia + ' · Semanal';
        }
        if (regla.frecuencia === 'ANUAL') {
            const mesIdx = Math.max(0, Math.min(11, (Number(regla.mesEjecucion) || 1) - 1));
            return 'Día ' + regla.diaEjecucion + ' ' + MESES_CORTOS[mesIdx] + ' · Anual';
        }
        return 'Día ' + regla.diaEjecucion + ' · Mensual';
    }

    function actualizarResumenProgramacion() {
        if (!progResumenCopia || !progFrecuencia) {
            return;
        }
        const freq = progFrecuencia.value || 'MENSUAL';
        if (freq === 'SEMANAL') {
            const diaIdx = Number(progDiaSemana ? progDiaSemana.value : 1) || 1;
            const nombreDia = (DIAS_SEMANA_ISO[diaIdx] || 'Lunes').toLowerCase();
            progResumenCopia.textContent = 'Se registrará automáticamente cada ' + nombreDia;
        } else if (freq === 'ANUAL') {
            const dia = Math.max(1, Math.min(31, Number(progDiaMes ? progDiaMes.value : 1) || 1));
            const mesIdx = Math.max(0, Math.min(11, (Number(progMes ? progMes.value : 1) || 1) - 1));
            progResumenCopia.textContent = 'Se registrará automáticamente cada día ' + dia + ' de ' + MESES_LARGOS[mesIdx].toLowerCase();
        } else {
            const dia = Math.max(1, Math.min(31, Number(progDiaMes ? progDiaMes.value : 1) || 1));
            progResumenCopia.textContent = 'Se registrará automáticamente el día ' + dia + ' de cada mes';
        }
    }

    function sincronizarCamposProgramacion() {
        const esEdicion = Boolean(transaccionEditandoId);
        const activo = !esEdicion && Boolean(programarToggle && programarToggle.checked);
        const freq = progFrecuencia ? progFrecuencia.value : 'MENSUAL';

        if (programarBloque) {
            programarBloque.classList.toggle('hidden', esEdicion);
        }
        if (programarCampos) {
            programarCampos.classList.toggle('hidden', !activo);
        }
        if (fechaWrap) {
            fechaWrap.classList.toggle('hidden', activo);
        }
        if (conceptoWrap) {
            conceptoWrap.classList.toggle('sm:col-span-7', !activo);
            conceptoWrap.classList.toggle('sm:col-span-12', activo);
        }
        if (inputFecha) {
            inputFecha.required = !activo;
        }
        if (activo && fechaAviso) {
            fechaAviso.classList.add('hidden');
        } else if (!activo) {
            actualizarAvisoFechaModal();
        }

        if (progDiaMesWrap) {
            progDiaMesWrap.classList.toggle('hidden', freq === 'SEMANAL');
            progDiaMesWrap.classList.toggle('sm:col-span-7', freq === 'MENSUAL');
            progDiaMesWrap.classList.toggle('sm:col-span-3', freq === 'ANUAL');
        }
        if (progDiaSemanaWrap) {
            progDiaSemanaWrap.classList.toggle('hidden', freq !== 'SEMANAL');
        }
        if (progMesWrap) {
            progMesWrap.classList.toggle('hidden', freq !== 'ANUAL');
        }

        if (btnSubmitTransaccion && !enviandoTransaccion) {
            if (esEdicion) {
                btnSubmitTransaccion.textContent = 'Guardar cambios';
            } else {
                btnSubmitTransaccion.textContent = activo ? 'Programar' : 'Registrar';
            }
        }

        actualizarResumenProgramacion();
    }

    function prepararPantallaConfirmacion(txGuardada, esEdicion, esProgramada = false) {
        const meta = metaCategoria(txGuardada.categoria);
        const esIngreso = txGuardada.tipo === 'INGRESO';
        const signo = esIngreso ? '+' : '−';

        if (txConfirmIconCat) {
            txConfirmIconCat.textContent = esProgramada ? 'event_repeat' : meta.icon;
        }
        if (txConfirmBadge) {
            txConfirmBadge.classList.remove('is-confirmed');
        }
        if (txConfirmTitulo) {
            if (esProgramada) {
                txConfirmTitulo.textContent = 'Regla programada';
            } else {
                txConfirmTitulo.textContent = esEdicion ? 'Movimiento actualizado' : 'Movimiento registrado';
            }
        }
        if (txConfirmConcepto) {
            txConfirmConcepto.textContent = txGuardada.concepto || '';
        }
        if (txConfirmImporte) {
            txConfirmImporte.textContent = signo + FORMATEADOR_NUM.format(Math.abs(Number(txGuardada.importe) || 0)) + ' €';
            txConfirmImporte.style.color = esIngreso ? 'var(--md-positive)' : 'var(--md-negative)';
        }
        if (txConfirmMeta) {
            if (esProgramada) {
                txConfirmMeta.textContent = (txGuardada.cuentaNombre || 'Cuenta')
                    + ' · ' + describirFrecuenciaRegla(txGuardada);
            } else {
                const fechaConfirm = typeof txGuardada.fecha === 'string' && txGuardada.fecha.length >= 10
                    ? ' · ' + formatearFechaCortaModal(txGuardada.fecha)
                    : '';
                txConfirmMeta.textContent = (txGuardada.cuentaNombre || 'Cuenta') + ' · ' + meta.label + fechaConfirm;
            }
        }
    }

    function mostrarFeedbackExito(categoria, confianza, justificacion) {
        if (!iaCategoriaFeedback) {
            return;
        }
        const meta = metaCategoria(categoria);
        const pct = typeof confianza === 'number' && !Number.isNaN(confianza)
            ? Math.round(confianza * 100) + '% confianza'
            : '';

        iaCategoriaFeedback.className = FEEDBACK_BASE_CLASS + ' bg-accent-soft text-on-surface border border-accent/30';
        iaCategoriaFeedback.innerHTML =
            '<div class="flex flex-wrap items-center justify-between gap-2 font-semibold text-accent">'
            + '  <span class="inline-flex items-center gap-1.5">'
            + '    <span class="material-symbols-rounded icon-xs icon-filled">auto_awesome</span>'
            + '    <span>Sugerencia: ' + escapeHtml(meta.label) + '</span>'
            + '  </span>'
            + (pct ? '  <span class="rounded-full bg-surface-container/90 text-on-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums">' + escapeHtml(pct) + '</span>' : '')
            + '</div>'
            + (justificacion ? '<p class="mt-1 text-on-surface-variant">' + escapeHtml(justificacion) + '</p>' : '');
    }

    function mostrarFeedbackAviso(mensaje) {
        if (!iaCategoriaFeedback) {
            return;
        }
        iaCategoriaFeedback.className = FEEDBACK_BASE_CLASS + ' bg-surface-container-high text-on-surface-variant border border-outline-variant';
        iaCategoriaFeedback.textContent = mensaje;
    }

    function renderizarProgramadas(reglas) {
        const items = Array.isArray(reglas) ? reglas : [];
        const activasCount = items.filter((r) => r.activa).length;

        if (programadasBadge) {
            programadasBadge.textContent = String(activasCount);
        }

        if (!listaProgramadas || !programadasVacio) {
            return;
        }
        listaProgramadas.innerHTML = '';

        if (items.length === 0) {
            programadasVacio.classList.remove('hidden');
            return;
        }
        programadasVacio.classList.add('hidden');

        items.forEach((regla) => {
            const meta = metaCategoria(regla.categoria);
            const esIngreso = regla.tipo === 'INGRESO';
            const signo = esIngreso ? '+' : '−';
            const colorImporte = esIngreso ? 'var(--md-positive)' : 'var(--md-negative)';
            const idSeguro = escapeHtml(regla.id);

            const card = document.createElement('article');
            card.className = 'prog-rule-row' + (regla.activa ? '' : ' is-paused');

            const estadoPill = regla.activa
                ? '<span class="rounded-full bg-accent-soft text-accent px-2 py-0.5 text-[10px] font-semibold">Activa</span>'
                : '<span class="rounded-full bg-surface-container-highest text-on-surface-variant px-2 py-0.5 text-[10px] font-semibold">Pausada</span>';

            const errorHtml = regla.ultimoError
                ? '<div class="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium" style="background-color: var(--md-negative-container); color: var(--md-negative);">'
                    + '  <span class="material-symbols-rounded icon-xs shrink-0">warning</span>'
                    + '  <span class="truncate">' + escapeHtml(regla.ultimoError) + '</span>'
                    + '</div>'
                : '';

            card.innerHTML =
                '<div class="flex items-start justify-between gap-3">'
                + '  <div class="flex items-center gap-2.5 min-w-0">'
                + '    <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container border border-outline-variant text-on-surface">'
                + '      <span class="material-symbols-rounded icon-sm">' + escapeHtml(meta.icon) + '</span>'
                + '    </span>'
                + '    <div class="min-w-0">'
                + '      <div class="flex items-center gap-1.5 flex-wrap">'
                + '        <p class="truncate text-xs sm:text-sm font-semibold text-on-surface">' + escapeHtml(regla.concepto) + '</p>'
                + '        ' + estadoPill
                + '      </div>'
                + '      <div class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-on-surface-variant">'
                + '        <span>' + escapeHtml(regla.cuentaNombre || 'Cuenta') + '</span>'
                + '        <span aria-hidden="true">·</span>'
                + '        <span>' + escapeHtml(describirFrecuenciaRegla(regla)) + '</span>'
                + '        <span aria-hidden="true">·</span>'
                + '        <span class="tabular-nums">Próx: ' + escapeHtml(formatearFechaSlash(regla.proximaEjecucion)) + '</span>'
                + '      </div>'
                + '    </div>'
                + '  </div>'
                + '  <div class="flex items-center gap-1.5 shrink-0">'
                + '    <p class="text-xs sm:text-sm font-bold tabular-nums mr-1" style="color:' + colorImporte + ';">'
                + '      ' + signo + escapeHtml(FORMATEADOR_NUM.format(Math.abs(Number(regla.importe) || 0))) + ' €'
                + '    </p>'
                + '    <button type="button" class="btn-icon-pill h-7 w-7" data-toggle-prog-id="' + idSeguro + '"'
                + '            title="' + (regla.activa ? 'Pausar regla' : 'Reanudar regla') + '"'
                + '            aria-label="' + (regla.activa ? 'Pausar ' : 'Reanudar ') + escapeHtml(regla.concepto) + '">'
                + '      <span class="material-symbols-rounded icon-xs">' + (regla.activa ? 'pause' : 'play_arrow') + '</span>'
                + '    </button>'
                + '    <button type="button" class="btn-icon-pill h-7 w-7 hover:text-negative" data-eliminar-prog-id="' + idSeguro + '"'
                + '            title="Eliminar regla programada"'
                + '            aria-label="Eliminar ' + escapeHtml(regla.concepto) + '">'
                + '      <span class="material-symbols-rounded icon-xs">delete_outline</span>'
                + '    </button>'
                + '  </div>'
                + '</div>'
                + errorHtml;

            listaProgramadas.appendChild(card);
        });
    }

    async function cargarProgramadas() {
        try {
            const response = await fetch('/api/finanzas/programadas', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) {
                return;
            }
            const reglas = await response.json();
            renderizarProgramadas(reglas);
        } catch (_) {
            // Fallback silencioso
        }
    }

    function abrirModalNuevaTransaccion(tipoInicial = 'GASTO', activarProgramar = false) {
        if (!modalTransaccion) {
            return;
        }
        const hoyISO = formatearFechaISO(new Date());
        transaccionEditandoId = null;
        fechaOriginalEdicion = null;
        restaurarVistaFormulario();
        resetearFeedbackCategoria();
        configurarModoModalTransaccion(false);

        if (inputConcepto) inputConcepto.value = '';
        if (inputImporte) inputImporte.value = '';

        const fechaInicial = (estado.fecha && estado.fecha <= hoyISO) ? estado.fecha : hoyISO;
        if (inputFecha) {
            inputFecha.max = hoyISO;
            inputFecha.value = fechaInicial;
        }

        const refDate = parsearFechaISO(fechaInicial);
        if (progFrecuencia) progFrecuencia.value = 'MENSUAL';
        if (progDiaMes) progDiaMes.value = String(refDate.getDate());
        if (progDiaSemana) {
            const diaIso = refDate.getDay() === 0 ? 7 : refDate.getDay();
            progDiaSemana.value = String(diaIso);
        }
        if (progMes) progMes.value = String(refDate.getMonth() + 1);
        if (programarToggle) {
            programarToggle.checked = Boolean(activarProgramar);
        }

        sincronizarCamposProgramacion();
        seleccionarTipoModal(tipoInicial || 'GASTO');
        seleccionarCategoriaModal('OTROS', false);

        if (estado.cuentaId && selectCuenta) {
            const existe = Array.from(selectCuenta.options).some((opt) => opt.value === estado.cuentaId);
            if (existe) {
                selectCuenta.value = estado.cuentaId;
            }
        }

        modalTransaccion.showModal();
        if (inputImporte) {
            inputImporte.focus();
        }
    }

    if (inputFecha) {
        inputFecha.addEventListener('change', actualizarAvisoFechaModal);
        inputFecha.addEventListener('input', actualizarAvisoFechaModal);
    }

    if (programarToggle) {
        programarToggle.addEventListener('change', sincronizarCamposProgramacion);
    }
    if (progFrecuencia) {
        progFrecuencia.addEventListener('change', sincronizarCamposProgramacion);
    }
    if (progDiaMes) {
        progDiaMes.addEventListener('input', actualizarResumenProgramacion);
        progDiaMes.addEventListener('change', actualizarResumenProgramacion);
    }
    if (progDiaSemana) {
        progDiaSemana.addEventListener('change', actualizarResumenProgramacion);
    }
    if (progMes) {
        progMes.addEventListener('change', actualizarResumenProgramacion);
    }

    if (btnAbrirProgramadas && modalProgramadas) {
        btnAbrirProgramadas.addEventListener('click', () => {
            modalProgramadas.showModal();
            cargarProgramadas();
        });
    }

    if (btnNuevaProgramadaDesdeModal) {
        btnNuevaProgramadaDesdeModal.addEventListener('click', () => {
            if (modalProgramadas && modalProgramadas.open) {
                modalProgramadas.close();
            }
            abrirModalNuevaTransaccion('GASTO', true);
        });
    }

    if (listaProgramadas) {
        listaProgramadas.addEventListener('click', async (e) => {
            const btnToggle = e.target.closest('[data-toggle-prog-id]');
            if (btnToggle) {
                const id = btnToggle.dataset.toggleProgId;
                btnToggle.disabled = true;
                try {
                    const response = await fetch('/api/finanzas/programadas/' + encodeURIComponent(id) + '/toggle', {
                        method: 'PATCH',
                        headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
                    });
                    if (!response.ok) {
                        mostrarToast('No se pudo actualizar el estado de la regla.', 'error', 4000);
                        return;
                    }
                    const actualizada = await response.json();
                    mostrarToast(
                        actualizada.activa ? 'Regla programada reanudada.' : 'Regla programada pausada.',
                        'info',
                        3200
                    );
                    await cargarProgramadas();
                    refrescarCuentasEnVivo();
                    cargarResumenFinanciero();
                } catch (_) {
                    mostrarToast('Error de conexión al actualizar la regla.', 'error', 4000);
                } finally {
                    btnToggle.disabled = false;
                }
                return;
            }

            const btnEliminar = e.target.closest('[data-eliminar-prog-id]');
            if (btnEliminar) {
                const id = btnEliminar.dataset.eliminarProgId;
                btnEliminar.disabled = true;
                try {
                    const response = await fetch('/api/finanzas/programadas/' + encodeURIComponent(id), {
                        method: 'DELETE',
                        headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
                    });
                    if (!response.ok) {
                        mostrarToast('No se pudo eliminar la regla programada.', 'error', 4000);
                        return;
                    }
                    mostrarToast('Regla programada eliminada.', 'success', 3200);
                    await cargarProgramadas();
                } catch (_) {
                    mostrarToast('Error de conexión al eliminar la regla.', 'error', 4000);
                } finally {
                    btnEliminar.disabled = false;
                }
            }
        });
    }

    botonesModalTipo.forEach((btn) => {
        btn.addEventListener('click', () => seleccionarTipoModal(btn.dataset.modalTipo));
    });

    if (modalCategoriaChipsWrap) {
        modalCategoriaChipsWrap.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-modal-categoria]');
            if (chip) {
                seleccionarCategoriaModal(chip.dataset.modalCategoria, false);
            }
        });
    }

    abrirModalNuevaTransaccionConFecha = (tipoInicial = 'GASTO', fechaForzadaISO = null) => {
        if (obtenerCuentasActuales().length === 0) {
            mostrarToast('Crea primero una cuenta antes de registrar un movimiento.', 'info', 4000);
            return;
        }
        abrirModalNuevaTransaccion(tipoInicial, false);
        if (fechaForzadaISO && inputFecha) {
            const hoyISO = formatearFechaISO(new Date());
            inputFecha.max = hoyISO;
            inputFecha.value = fechaForzadaISO <= hoyISO ? fechaForzadaISO : hoyISO;
            actualizarAvisoFechaModal();
        }
    };

    // Apertura en modo CREACIÓN (+ Nuevo gasto / + Nuevo ingreso)
    botonesAbrirTransaccion.forEach((btn) => {
        btn.addEventListener('click', () => {
            abrirModalNuevaTransaccion(btn.dataset.abrirTransaccion || 'GASTO', false);
        });
    });

    // Apertura precargada desde la tarjeta de validación de factura/documento IA
    abrirModalConExtraccion = (datos, cuentaId) => {
        if (!modalTransaccion || !datos) {
            return;
        }
        const hoyISO = formatearFechaISO(new Date());
        abrirModalNuevaTransaccion(datos.tipo || 'GASTO', false);
        if (inputConcepto && datos.concepto) {
            inputConcepto.value = String(datos.concepto);
        }
        if (inputImporte && datos.importe != null && datos.importe !== '') {
            inputImporte.value = String(datos.importe);
        }
        if (inputFecha && datos.fecha) {
            inputFecha.value = datos.fecha <= hoyISO ? datos.fecha : hoyISO;
            actualizarAvisoFechaModal();
        }
        if (datos.categoria) {
            seleccionarCategoriaModal(datos.categoria, true);
        }
        if (selectCuenta && cuentaId) {
            const existe = Array.from(selectCuenta.options).some((opt) => opt.value === String(cuentaId));
            if (existe) {
                selectCuenta.value = String(cuentaId);
            }
        }
    };

    // Apertura en modo EDICIÓN desde botón de fila
    abrirModalEditarTransaccion = (tx) => {
        if (!modalTransaccion || !tx) {
            return;
        }
        const hoyISO = formatearFechaISO(new Date());
        transaccionEditandoId = String(tx.id);
        restaurarVistaFormulario();
        resetearFeedbackCategoria();
        configurarModoModalTransaccion(true);

        if (programarToggle) {
            programarToggle.checked = false;
        }
        if (selectCuenta && tx.cuentaId) {
            selectCuenta.value = String(tx.cuentaId);
        }
        if (inputConcepto) {
            inputConcepto.value = tx.concepto || '';
        }
        if (inputImporte) {
            const num = Number(tx.importe);
            inputImporte.value = Number.isNaN(num) ? '' : num.toFixed(2);
        }
        const fechaTxISO = (typeof tx.fecha === 'string' && tx.fecha.length >= 10)
            ? tx.fecha.substring(0, 10)
            : (estado.fecha || hoyISO);
        fechaOriginalEdicion = fechaTxISO;
        if (inputFecha) {
            inputFecha.max = hoyISO;
            inputFecha.value = fechaTxISO;
        }
        sincronizarCamposProgramacion();
        seleccionarTipoModal(tx.tipo || 'GASTO');
        seleccionarCategoriaModal(tx.categoria || 'OTROS', false);

        modalTransaccion.showModal();
        if (inputConcepto) {
            inputConcepto.focus();
        }
    };

    // Apertura del modal de eliminación de transacción
    abrirModalEliminarTransaccion = (tx) => {
        if (!modalEliminarTx || !tx) {
            return;
        }
        transaccionEliminando = tx;
        const esTransferencia = tx.tipo === 'TRANSFERENCIA';
        const esIngreso = tx.tipo === 'INGRESO';
        const esTransferenciaEntrada = esTransferencia
            && typeof tx.concepto === 'string'
            && tx.concepto.startsWith('Transferencia desde');
        const signo = (esIngreso || esTransferenciaEntrada) ? '+' : '−';
        const avisoEl = document.getElementById('eliminar-tx-aviso');

        if (labelEliminarTxConcepto) {
            labelEliminarTxConcepto.textContent = tx.concepto || 'Movimiento';
        }
        if (labelEliminarTxImporte) {
            labelEliminarTxImporte.textContent = signo + FORMATEADOR_NUM.format(Math.abs(Number(tx.importe) || 0)) + ' €';
            labelEliminarTxImporte.style.color = esTransferencia
                ? 'var(--md-accent)'
                : (esIngreso ? 'var(--md-positive)' : 'var(--md-negative)');
        }
        if (labelEliminarTxCuenta) {
            labelEliminarTxCuenta.textContent = tx.cuentaNombre || 'Cuenta';
        }
        if (avisoEl) {
            if (esTransferencia) {
                avisoEl.innerHTML = 'Esta operación es una <strong class="font-medium text-on-surface">transferencia entre cuentas</strong>. '
                    + 'Al eliminarla, se borrarán ambos movimientos vinculados y se revertirá el saldo en las dos cuentas.';
            } else {
                avisoEl.innerHTML = 'Cuenta: <strong id="eliminar-tx-cuenta" class="font-medium text-on-surface">'
                    + escapeHtml(tx.cuentaNombre || 'Cuenta')
                    + '</strong>. Al confirmar, el saldo se recalculará automáticamente.';
            }
        }
        if (btnConfirmarEliminarTx) {
            btnConfirmarEliminarTx.disabled = false;
        }
        modalEliminarTx.showModal();
    };

    // Delegación de eventos Editar / Eliminar en la lista de movimientos
    if (listaTransacciones) {
        listaTransacciones.addEventListener('click', (e) => {
            const btnEditar = e.target.closest('[data-editar-tx-id]');
            if (btnEditar) {
                const id = btnEditar.dataset.editarTxId;
                const tx = transaccionesPeriodoActual.find((item) => String(item.id) === String(id));
                if (tx) {
                    abrirModalEditarTransaccion(tx);
                } else {
                    mostrarToast('Espera un instante a que terminen de cargarse los movimientos.', 'info', 3000);
                }
                return;
            }

            const btnEliminar = e.target.closest('[data-eliminar-tx-id]');
            if (btnEliminar) {
                const id = btnEliminar.dataset.eliminarTxId;
                const tx = transaccionesPeriodoActual.find((item) => String(item.id) === String(id));
                if (tx) {
                    abrirModalEliminarTransaccion(tx);
                } else {
                    mostrarToast('Espera un instante a que terminen de cargarse los movimientos.', 'info', 3000);
                }
            }
        });
    }

    // Envío REST JSON con CSRF + efecto Distortion Wave al confirmar
    if (formTransaccion) {
        formTransaccion.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (enviandoTransaccion) {
                return;
            }

            const cuentaId = selectCuenta ? selectCuenta.value : '';
            const concepto = inputConcepto ? inputConcepto.value.trim() : '';
            const importe = inputImporte ? parseFloat(inputImporte.value) : NaN;
            const tipo = inputTipo ? inputTipo.value : 'GASTO';
            const categoria = inputCategoria ? inputCategoria.value : 'OTROS';
            const esEdicion = Boolean(transaccionEditandoId);
            const esProgramada = !esEdicion && Boolean(programarToggle && programarToggle.checked);
            const hoyISO = formatearFechaISO(new Date());

            if (!cuentaId || !concepto || Number.isNaN(importe) || importe <= 0) {
                mostrarToast('Completa cuenta, concepto y un importe mayor que 0.', 'error', 4000);
                return;
            }

            let url;
            let method;
            let payload;

            if (esProgramada) {
                const frecuencia = progFrecuencia ? progFrecuencia.value : 'MENSUAL';
                const diaEjecucion = frecuencia === 'SEMANAL'
                    ? parseInt(progDiaSemana ? progDiaSemana.value : '1', 10)
                    : parseInt(progDiaMes ? progDiaMes.value : '1', 10);
                const mesEjecucion = frecuencia === 'ANUAL'
                    ? parseInt(progMes ? progMes.value : '1', 10)
                    : null;

                const diaMax = frecuencia === 'SEMANAL' ? 7 : 31;
                if (Number.isNaN(diaEjecucion) || diaEjecucion < 1 || diaEjecucion > diaMax) {
                    mostrarToast(
                        frecuencia === 'SEMANAL'
                            ? 'Selecciona un día de la semana válido.'
                            : 'Introduce un día del mes entre 1 y 31.',
                        'error',
                        4000
                    );
                    return;
                }

                url = '/api/finanzas/programadas';
                method = 'POST';
                payload = {
                    cuentaId: cuentaId,
                    concepto: concepto,
                    importe: Number(importe.toFixed(2)),
                    tipo: tipo,
                    categoria: categoria,
                    frecuencia: frecuencia,
                    diaEjecucion: diaEjecucion,
                    mesEjecucion: mesEjecucion
                };
            } else {
                const fecha = (inputFecha && inputFecha.value) ? inputFecha.value : estado.fecha;
                if (fecha && fecha > hoyISO) {
                    mostrarToast('La fecha de la transacción no puede ser posterior a hoy.', 'error', 4500);
                    return;
                }

                url = esEdicion
                    ? '/api/finanzas/transacciones/' + encodeURIComponent(transaccionEditandoId)
                    : '/api/finanzas/transacciones';
                method = esEdicion ? 'PUT' : 'POST';
                payload = {
                    cuentaId: cuentaId,
                    concepto: concepto,
                    importe: Number(importe.toFixed(2)),
                    tipo: tipo,
                    categoria: categoria,
                    fecha: fecha
                };
            }

            const textoBotonOriginal = esEdicion
                ? 'Guardar cambios'
                : (esProgramada ? 'Programar' : 'Registrar');

            enviandoTransaccion = true;
            if (btnSubmitTransaccion) {
                btnSubmitTransaccion.disabled = true;
                btnSubmitTransaccion.textContent = 'Guardando...';
            }

            try {
                const response = await fetch(url, {
                    method: method,
                    headers: obtenerCabecerasCsrf({
                        'Content-Type': 'application/json',
                        Accept: 'application/json'
                    }),
                    body: JSON.stringify(payload)
                });

                if (response.status === 401) {
                    mostrarToast('Tu sesión ha expirado. Recarga la página para iniciar sesión.', 'error', 5000);
                    enviandoTransaccion = false;
                    if (btnSubmitTransaccion) {
                        btnSubmitTransaccion.disabled = false;
                        btnSubmitTransaccion.textContent = textoBotonOriginal;
                    }
                    return;
                }

                if (!response.ok) {
                    let mensajeError = esProgramada
                        ? 'No se pudo programar el movimiento recurrente.'
                        : (esEdicion
                            ? 'No se pudieron guardar los cambios del movimiento.'
                            : 'No se pudo registrar el movimiento.');
                    try {
                        const errBody = await response.json();
                        if (errBody && errBody.message) {
                            mensajeError = errBody.message;
                        }
                    } catch (_) {
                        // Ignorar si no es JSON
                    }
                    mostrarToast(mensajeError, 'error', 4800);
                    enviandoTransaccion = false;
                    if (btnSubmitTransaccion) {
                        btnSubmitTransaccion.disabled = false;
                        btnSubmitTransaccion.textContent = textoBotonOriginal;
                    }
                    return;
                }

                const guardada = await response.json();
                prepararPantallaConfirmacion(guardada, esEdicion, esProgramada);
                refrescoPendienteAlCerrar = true;
                refrescoProgramadasPendiente = esProgramada;

                cancelarOndaActiva = triggerDistortionWave({
                    container: modalTransaccionInner,
                    originButton: btnSubmitTransaccion,
                    onPeak: () => {
                        if (formTransaccion) {
                            formTransaccion.classList.add('hidden');
                        }
                        if (transaccionConfirmacion) {
                            transaccionConfirmacion.classList.remove('hidden');
                        }
                        requestAnimationFrame(() => {
                            if (txConfirmBadge) {
                                txConfirmBadge.classList.add('is-confirmed');
                                if (motionAnimate) {
                                    try {
                                        motionAnimate(
                                            txConfirmBadge,
                                            { scale: [0.84, 1.06, 1] },
                                            { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                                        );
                                    } catch (_) {
                                        // Fallback CSS
                                    }
                                }
                            }
                        });
                    },
                    onComplete: () => {
                        cancelarOndaActiva = null;
                        confirmacionCloseTimer = window.setTimeout(() => {
                            confirmacionCloseTimer = null;
                            if (modalTransaccion && modalTransaccion.open) {
                                modalTransaccion.close();
                            }
                        }, 550);
                    }
                });
            } catch (_) {
                mostrarToast('Error de conexión al guardar el movimiento.', 'error', 4500);
                enviandoTransaccion = false;
                if (btnSubmitTransaccion) {
                    btnSubmitTransaccion.disabled = false;
                    btnSubmitTransaccion.textContent = textoBotonOriginal;
                }
            }
        });
    }

    if (modalTransaccion) {
        modalTransaccion.addEventListener('close', () => {
            const debeRefrescar = refrescoPendienteAlCerrar;
            const debeRefrescarProgramadas = refrescoProgramadasPendiente;
            refrescoPendienteAlCerrar = false;
            refrescoProgramadasPendiente = false;
            restaurarVistaFormulario();
            resetearFeedbackCategoria();
            transaccionEditandoId = null;
            fechaOriginalEdicion = null;
            if (programarToggle) {
                programarToggle.checked = false;
            }
            if (fechaAviso) {
                fechaAviso.classList.add('hidden');
            }
            sincronizarCamposProgramacion();

            if (debeRefrescarProgramadas) {
                cargarProgramadas();
            }
            if (debeRefrescar) {
                refrescarCuentasEnVivo();
                cargarResumenFinanciero();
            }
        });
    }

    // Sincronización inicial del badge de reglas programadas activas
    cargarProgramadas();

    // Confirmar eliminación REST DELETE /api/finanzas/transacciones/{id}
    if (btnConfirmarEliminarTx) {
        btnConfirmarEliminarTx.addEventListener('click', async () => {
            if (!transaccionEliminando) {
                return;
            }
            const id = transaccionEliminando.id;
            btnConfirmarEliminarTx.disabled = true;

            try {
                const response = await fetch('/api/finanzas/transacciones/' + encodeURIComponent(id), {
                    method: 'DELETE',
                    headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
                });

                if (response.status === 401) {
                    mostrarToast('Tu sesión ha expirado. Recarga la página para iniciar sesión.', 'error', 5000);
                    btnConfirmarEliminarTx.disabled = false;
                    return;
                }

                if (!response.ok) {
                    let mensajeError = 'No se pudo eliminar el movimiento.';
                    try {
                        const errBody = await response.json();
                        if (errBody && errBody.message) {
                            mensajeError = errBody.message;
                        }
                    } catch (_) {
                        // Ignorar si no es JSON
                    }
                    mostrarToast(mensajeError, 'error', 5000);
                    btnConfirmarEliminarTx.disabled = false;
                    return;
                }

                transaccionEliminando = null;
                if (modalEliminarTx && modalEliminarTx.open) {
                    modalEliminarTx.close();
                }
                mostrarToast('Movimiento eliminado y saldo revertido.', 'success', 4000);
                refrescarCuentasEnVivo();
                cargarResumenFinanciero();
            } catch (_) {
                mostrarToast('Error de conexión al eliminar el movimiento.', 'error', 4500);
                btnConfirmarEliminarTx.disabled = false;
            }
        });
    }

    if (modalEliminarTx) {
        modalEliminarTx.addEventListener('close', () => {
            transaccionEliminando = null;
            if (btnConfirmarEliminarTx) {
                btnConfirmarEliminarTx.disabled = false;
            }
        });
    }

    if (btnSugerirCategoria) {
        btnSugerirCategoria.addEventListener('click', async () => {
            const concepto = inputConcepto ? inputConcepto.value.trim() : '';
            if (!concepto) {
                mostrarFeedbackAviso('Escribe un concepto para sugerir la categoría automáticamente.');
                if (inputConcepto) {
                    inputConcepto.focus();
                }
                return;
            }

            if (categoriaAbortController) {
                categoriaAbortController.abort();
            }

            const controller = new AbortController();
            categoriaAbortController = controller;
            btnSugerirCategoria.disabled = true;
            if (btnSugerirTexto) {
                btnSugerirTexto.textContent = 'Analizando...';
            }
            if (iaCategoriaFeedback) {
                iaCategoriaFeedback.className = 'hidden ' + FEEDBACK_BASE_CLASS;
                iaCategoriaFeedback.textContent = '';
            }

            const params = new URLSearchParams({ concepto: concepto });
            if (inputTipo && inputTipo.value) {
                params.set('tipo', inputTipo.value);
            }

            try {
                const response = await fetch('/api/analisis/categorizar?' + params.toString(), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal
                });

                if (!response.ok) {
                    let mensajeError = 'No se pudo sugerir una categoría automáticamente. Puedes seleccionarla manualmente.';
                    try {
                        const errBody = await response.json();
                        if (errBody && errBody.message) {
                            mensajeError = errBody.message + ' Puedes elegir la categoría manualmente.';
                        }
                    } catch (_) {
                        // Ignorar si no es JSON
                    }
                    mostrarFeedbackAviso(mensajeError);
                    return;
                }

                const data = await response.json();
                if (data && data.categoria) {
                    seleccionarCategoriaModal(data.categoria, true);
                    mostrarFeedbackExito(data.categoria, data.nivelConfianza, data.justificacion);
                } else {
                    mostrarFeedbackAviso('No se recibió una categoría válida. Puedes seleccionarla manualmente.');
                }
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    return;
                }
                mostrarFeedbackAviso('No se pudo conectar con el servicio de categorización. Puedes elegir la categoría manualmente.');
            } finally {
                if (categoriaAbortController === controller) {
                    categoriaAbortController = null;
                    btnSugerirCategoria.disabled = false;
                    if (btnSugerirTexto) {
                        btnSugerirTexto.textContent = 'Sugerir con IA';
                    }
                }
            }
        });
    }
}

// =========================================================================
// 9. Panel lateral Asesor Financiero IA (Historial Gemini + Markdown + Facturas)
// =========================================================================
function renderizarMarkdownSeguro(texto) {
    const raw = texto == null ? '' : String(texto);
    try {
        if (window.marked && typeof window.marked.parse === 'function') {
            const html = window.marked.parse(raw, { breaks: true, gfm: true });
            if (window.DOMPurify && typeof window.DOMPurify.sanitize === 'function') {
                return window.DOMPurify.sanitize(html);
            }
        }
    } catch (_) {
        // Fallback seguro a texto escapado si falla la librería CDN
    }
    return escapeHtml(raw).replace(/\r?\n/g, '<br>');
}

function formatearTamanoArchivo(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatearFechaCortaConv(isoDateTime) {
    if (!isoDateTime) return '';
    try {
        const d = new Date(isoDateTime);
        if (Number.isNaN(d.getTime())) return '';
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = MESES_CORTOS[d.getMonth()] || '';
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return dia + ' ' + mes + ' · ' + hh + ':' + mm;
    } catch (_) {
        return '';
    }
}

function inicializarAsesorIA() {
    const panelAsesor = document.getElementById('panel-asesor');
    const chatOverlay = document.getElementById('chat-overlay');
    const btnAsesor = document.getElementById('btn-asesor');
    const btnCerrar = document.getElementById('btn-cerrar-asesor');
    const btnLimpiar = document.getElementById('btn-limpiar-historial');

    const tabChatActivo = document.getElementById('tab-chat-activo');
    const tabChatHistorial = document.getElementById('tab-chat-historial');
    const chatHistorialCount = document.getElementById('chat-historial-count');
    const btnNuevaConversacion = document.getElementById('btn-nueva-conversacion');
    const vistaHistorial = document.getElementById('vista-asesor-historial');
    const listaConversaciones = document.getElementById('lista-conversaciones');
    const conversacionesVacio = document.getElementById('conversaciones-vacio');

    const chatHistory = document.getElementById('chat-history');
    const chatThinking = document.getElementById('chat-thinking');
    const chatThinkingTexto = document.getElementById('chat-thinking-texto');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatSubmit = document.getElementById('chat-submit');
    const chatModo = document.getElementById('chat-modo');

    const btnAdjuntar = document.getElementById('btn-adjuntar-archivo');
    const inputArchivo = document.getElementById('chat-archivo-input');
    const previewArchivo = document.getElementById('chat-archivo-preview');
    const previewIcono = document.getElementById('chat-archivo-icono');
    const previewNombre = document.getElementById('chat-archivo-nombre');
    const previewMeta = document.getElementById('chat-archivo-meta');
    const btnQuitarArchivo = document.getElementById('btn-quitar-archivo');

    if (!panelAsesor || !chatForm || !chatHistory) {
        return;
    }

    const STORAGE_KEY = 'lamna_conversation_id';
    const TIPOS_ADJUNTO_OK = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
    const MAX_BYTES_ADJUNTO = 10 * 1024 * 1024;

    let currentConversationId = sessionStorage.getItem(STORAGE_KEY) || generarUUID();
    sessionStorage.setItem(STORAGE_KEY, currentConversationId);
    let activeEventSource = null;
    let archivoPendiente = null;
    let conversacionesCache = [];

    function mostrarVistaAsesor(vista) {
        const esHistorial = vista === 'historial';
        if (chatHistory) chatHistory.classList.toggle('hidden', esHistorial);
        if (vistaHistorial) vistaHistorial.classList.toggle('hidden', !esHistorial);
        if (tabChatActivo) {
            tabChatActivo.classList.toggle('is-active', !esHistorial);
            tabChatActivo.setAttribute('aria-selected', String(!esHistorial));
        }
        if (tabChatHistorial) {
            tabChatHistorial.classList.toggle('is-active', esHistorial);
            tabChatHistorial.setAttribute('aria-selected', String(esHistorial));
        }
        if (esHistorial) {
            cargarListaConversaciones();
        }
    }

    function abrirPanel() {
        panelAsesor.classList.remove('translate-x-full');
        if (chatOverlay) {
            chatOverlay.classList.remove('hidden');
        }
        if (btnAsesor) {
            btnAsesor.setAttribute('aria-expanded', 'true');
        }
        cargarListaConversaciones();
        if (chatInput) {
            chatInput.focus();
        }
    }

    function cerrarPanel() {
        panelAsesor.classList.add('translate-x-full');
        if (chatOverlay) {
            chatOverlay.classList.add('hidden');
        }
        if (btnAsesor) {
            btnAsesor.setAttribute('aria-expanded', 'false');
        }
    }

    function setEstadoPensando(pensando, texto) {
        if (chatInput) chatInput.disabled = pensando;
        if (chatSubmit) chatSubmit.disabled = pensando;
        if (chatModo) chatModo.disabled = pensando;
        if (btnAdjuntar) btnAdjuntar.disabled = pensando;
        if (chatThinkingTexto && texto) {
            chatThinkingTexto.textContent = texto;
        }
        if (chatThinking) {
            chatThinking.classList.toggle('hidden', !pensando);
        }
        if (!pensando && chatInput) {
            chatInput.focus();
        }
    }

    function scrollAlFinal() {
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function quitarPlaceholderSiExiste() {
        const ph = document.getElementById('chat-placeholder');
        if (ph) {
            ph.remove();
        }
    }

    function restaurarPlaceholderChat() {
        chatHistory.innerHTML =
            '<div id="chat-placeholder" class="rounded-2xl bg-surface-container-high border border-outline-variant p-3.5 text-xs leading-relaxed text-on-surface-variant">'
            + 'Hola, soy <strong class="font-semibold text-on-surface">Lamna AI</strong>. '
            + 'Pregúntame sobre ahorro, presupuesto, cuentas conjuntas o inversión, o adjunta una foto/PDF de una factura para extraerla y validarla.'
            + '</div>';
    }

    function crearBurbujaUsuario(texto, adjuntoNombre) {
        const bubble = document.createElement('div');
        bubble.className = 'ml-auto max-w-[86%] rounded-2xl rounded-br-sm bg-primary text-on-primary px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap';
        if (adjuntoNombre) {
            const tag = document.createElement('div');
            tag.className = 'chat-attachment-tag';
            tag.innerHTML =
                '<span class="material-symbols-rounded icon-xs">attach_file</span>'
                + '<span class="truncate max-w-[14rem]">' + escapeHtml(adjuntoNombre) + '</span>';
            bubble.appendChild(tag);
        }
        if (texto) {
            const span = document.createElement('div');
            span.textContent = texto;
            bubble.appendChild(span);
        }
        return bubble;
    }

    function crearBurbujaAsistente(markdownInicial) {
        const bubble = document.createElement('div');
        bubble.className = 'mr-auto max-w-[90%] rounded-2xl rounded-bl-sm bg-surface-container-high border border-outline-variant text-on-surface px-3.5 py-2.5 markdown-body';
        if (markdownInicial) {
            bubble.innerHTML = renderizarMarkdownSeguro(markdownInicial);
        }
        return bubble;
    }

    function seleccionarArchivoPendiente(file) {
        if (!file) {
            return;
        }
        const tipoNormalizado = (file.type || '').toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : (file.type || '').toLowerCase();
        if (!TIPOS_ADJUNTO_OK.has(tipoNormalizado)) {
            mostrarToast('Formato no soportado. Adjunta una imagen JPG, PNG, WEBP o un PDF.', 'error', 4000);
            return;
        }
        if (file.size > MAX_BYTES_ADJUNTO) {
            mostrarToast('El archivo supera el límite de 10 MB.', 'error', 4000);
            return;
        }
        archivoPendiente = file;
        if (previewIcono) {
            previewIcono.textContent = tipoNormalizado === 'application/pdf' ? 'picture_as_pdf' : 'image';
        }
        if (previewNombre) {
            previewNombre.textContent = file.name || 'captura.png';
        }
        if (previewMeta) {
            const ext = tipoNormalizado === 'application/pdf'
                ? 'PDF'
                : tipoNormalizado.replace('image/', '').toUpperCase();
            previewMeta.textContent = ext + ' · ' + formatearTamanoArchivo(file.size);
        }
        if (previewArchivo) {
            previewArchivo.classList.remove('hidden');
        }
        mostrarVistaAsesor('chat');
    }

    function limpiarArchivoPendiente() {
        archivoPendiente = null;
        if (inputArchivo) {
            inputArchivo.value = '';
        }
        if (previewArchivo) {
            previewArchivo.classList.add('hidden');
        }
    }

    function iniciarNuevaConversacion() {
        if (activeEventSource) {
            activeEventSource.close();
            activeEventSource = null;
            setEstadoPensando(false);
        }
        currentConversationId = generarUUID();
        sessionStorage.setItem(STORAGE_KEY, currentConversationId);
        limpiarArchivoPendiente();
        restaurarPlaceholderChat();
        mostrarVistaAsesor('chat');
        renderizarListaConversaciones();
        if (chatInput) {
            chatInput.focus();
        }
    }

    function renderizarListaConversaciones() {
        if (chatHistorialCount) {
            chatHistorialCount.textContent = String(conversacionesCache.length);
        }
        if (!listaConversaciones || !conversacionesVacio) {
            return;
        }
        if (conversacionesCache.length === 0) {
            listaConversaciones.innerHTML = '';
            conversacionesVacio.classList.remove('hidden');
            return;
        }
        conversacionesVacio.classList.add('hidden');
        listaConversaciones.innerHTML = conversacionesCache.map((conv) => {
            const actual = conv.id === currentConversationId;
            const idEsc = escapeHtml(conv.id);
            const tituloEsc = escapeHtml(conv.titulo || 'Conversación');
            const fecha = formatearFechaCortaConv(conv.updatedAt);
            const msgs = Number(conv.totalMensajes) || 0;
            return '<div class="chat-history-item' + (actual ? ' is-current' : '') + '"'
                + ' role="button" tabindex="0"'
                + ' data-abrir-conv-id="' + idEsc + '">'
                + '<span class="material-symbols-rounded icon-sm text-accent shrink-0">chat_bubble</span>'
                + '<div class="min-w-0 flex-1">'
                + '<p class="truncate text-xs font-semibold text-on-surface">' + tituloEsc + '</p>'
                + '<p class="text-[10px] text-on-surface-variant tabular-nums">'
                + escapeHtml(fecha) + ' · ' + msgs + (msgs === 1 ? ' mensaje' : ' mensajes')
                + '</p>'
                + '</div>'
                + '<button type="button" class="chat-history-delete"'
                + ' data-borrar-conv-id="' + idEsc + '"'
                + ' aria-label="Eliminar conversación ' + tituloEsc + '"'
                + ' title="Eliminar conversación">'
                + '<span class="material-symbols-rounded icon-xs">delete_outline</span>'
                + '</button>'
                + '</div>';
        }).join('');
    }

    async function cargarListaConversaciones() {
        try {
            const response = await fetch('/api/chat/conversaciones', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) {
                return;
            }
            const data = await response.json();
            conversacionesCache = Array.isArray(data) ? data : [];
            renderizarListaConversaciones();
        } catch (_) {
            // Silencioso si no hay conexión
        }
    }

    async function abrirConversacionGuardada(id) {
        if (!id) {
            return;
        }
        if (activeEventSource) {
            activeEventSource.close();
            activeEventSource = null;
            setEstadoPensando(false);
        }
        try {
            const response = await fetch('/api/chat/' + encodeURIComponent(id) + '/historial', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) {
                mostrarToast('No se pudo cargar esa conversación.', 'error', 3500);
                return;
            }
            const mensajes = await response.json();
            currentConversationId = id;
            sessionStorage.setItem(STORAGE_KEY, currentConversationId);
            chatHistory.innerHTML = '';

            if (!Array.isArray(mensajes) || mensajes.length === 0) {
                restaurarPlaceholderChat();
            } else {
                mensajes.forEach((m) => {
                    const rol = String(m.rol || '').toUpperCase();
                    if (rol === 'ASSISTANT') {
                        chatHistory.appendChild(crearBurbujaAsistente(m.contenido || ''));
                    } else {
                        chatHistory.appendChild(crearBurbujaUsuario(m.contenido || '', m.adjuntoNombre || null));
                    }
                });
            }
            mostrarVistaAsesor('chat');
            renderizarListaConversaciones();
            scrollAlFinal();
        } catch (_) {
            mostrarToast('Error de conexión al abrir la conversación.', 'error', 3500);
        }
    }

    async function borrarConversacionPorId(id) {
        if (!id) {
            return;
        }
        try {
            await fetch('/api/chat/' + encodeURIComponent(id), {
                method: 'DELETE',
                headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
            });
        } catch (_) {
            // Continuar limpiando UI
        }
        conversacionesCache = conversacionesCache.filter((c) => c.id !== id);
        if (id === currentConversationId) {
            iniciarNuevaConversacion();
        } else {
            renderizarListaConversaciones();
        }
        cargarListaConversaciones();
        mostrarToast('Conversación eliminada.', 'info', 2800);
    }

    function crearTarjetaValidacionDocumento(respuesta) {
        const extraccion = respuesta && respuesta.extraccion ? respuesta.extraccion : null;
        const card = document.createElement('div');
        card.className = 'doc-validation-card';

        if (!extraccion || !extraccion.esDocumentoFinanciero) {
            card.classList.add('is-warning');
            const motivo = (extraccion && extraccion.justificacion)
                ? extraccion.justificacion
                : 'No se han detectado datos de factura, ticket o nómina en este archivo.';
            card.innerHTML =
                '<div class="flex items-start gap-2.5">'
                + '<span class="material-symbols-rounded icon-sm shrink-0" style="color: var(--md-negative);">warning</span>'
                + '<div class="min-w-0 flex-1">'
                + '<p class="text-xs font-semibold text-on-surface">No parece un documento financiero</p>'
                + '<p class="mt-0.5 text-[11px] leading-relaxed text-on-surface-variant">' + escapeHtml(motivo) + '</p>'
                + '</div>'
                + '</div>';
            return card;
        }

        const hoyISO = formatearFechaISO(new Date());
        const fechaValor = extraccion.fechaDetectada && extraccion.fechaDetectada <= hoyISO
            ? extraccion.fechaDetectada
            : hoyISO;
        const confianzaPct = Math.round((Number(extraccion.nivelConfianza) || 0) * 100);
        const tipoInicial = extraccion.tipo === 'INGRESO' ? 'INGRESO' : 'GASTO';
        const categoriaInicial = CATEGORIAS_META[extraccion.categoria] ? extraccion.categoria : 'OTROS';
        const cuentas = obtenerCuentasActuales();

        const opcionesCategoria = Object.entries(CATEGORIAS_META).map(([cod, meta]) => (
            '<option value="' + escapeHtml(cod) + '"' + (cod === categoriaInicial ? ' selected' : '') + '>'
            + escapeHtml(meta.label) + '</option>'
        )).join('');

        const opcionesCuenta = cuentas.length > 0
            ? cuentas.map((c) => {
                const selected = estado.cuentaId && String(c.id) === String(estado.cuentaId) ? ' selected' : '';
                return '<option value="' + escapeHtml(c.id) + '"' + selected + '>' + escapeHtml(c.nombre) + '</option>';
            }).join('')
            : '<option value="">Sin cuentas disponibles</option>';

        card.innerHTML =
            '<div class="flex items-center justify-between gap-2">'
            + '<div class="flex items-center gap-2 min-w-0">'
            + '<span class="material-symbols-rounded icon-sm text-accent shrink-0">receipt_long</span>'
            + '<span class="truncate text-xs font-semibold text-on-surface">Validar movimiento detectado</span>'
            + '</div>'
            + '<span class="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent tabular-nums shrink-0">'
            + confianzaPct + '% confianza'
            + '</span>'
            + '</div>'
            + (extraccion.justificacion
                ? '<p class="text-[11px] leading-relaxed text-on-surface-variant">' + escapeHtml(extraccion.justificacion) + '</p>'
                : '')
            + '<div class="grid grid-cols-2 gap-2">'
            + '<div class="doc-validation-field col-span-2">'
            + '<label>Concepto</label>'
            + '<input type="text" data-doc-concepto maxlength="255" class="m3-input py-1.5 px-2.5 text-xs"'
            + ' value="' + escapeHtml(extraccion.concepto || '') + '">'
            + '</div>'
            + '<div class="doc-validation-field">'
            + '<label>Importe (€)</label>'
            + '<input type="number" data-doc-importe step="0.01" min="0.01" class="m3-input py-1.5 px-2.5 text-xs tabular-nums"'
            + ' value="' + escapeHtml(extraccion.importe != null ? extraccion.importe : '') + '">'
            + '</div>'
            + '<div class="doc-validation-field">'
            + '<label>Tipo</label>'
            + '<select data-doc-tipo class="m3-select py-1.5 px-2.5 text-xs">'
            + '<option value="GASTO"' + (tipoInicial === 'GASTO' ? ' selected' : '') + '>Gasto</option>'
            + '<option value="INGRESO"' + (tipoInicial === 'INGRESO' ? ' selected' : '') + '>Ingreso</option>'
            + '</select>'
            + '</div>'
            + '<div class="doc-validation-field">'
            + '<label>Categoría</label>'
            + '<select data-doc-categoria class="m3-select py-1.5 px-2.5 text-xs">' + opcionesCategoria + '</select>'
            + '</div>'
            + '<div class="doc-validation-field">'
            + '<label>Fecha</label>'
            + '<input type="date" data-doc-fecha max="' + escapeHtml(hoyISO) + '" class="m3-input py-1.5 px-2.5 text-xs tabular-nums"'
            + ' value="' + escapeHtml(fechaValor) + '">'
            + '</div>'
            + '<div class="doc-validation-field col-span-2">'
            + '<label>Cuenta destino</label>'
            + '<select data-doc-cuenta class="m3-select py-1.5 px-2.5 text-xs">' + opcionesCuenta + '</select>'
            + '</div>'
            + '</div>'
            + '<p data-doc-error class="hidden text-[11px] font-medium" style="color: var(--md-negative);"></p>'
            + '<div data-doc-acciones class="flex flex-wrap items-center gap-1.5 pt-1">'
            + '<button type="button" data-doc-aceptar class="btn-pill btn-pill-primary h-8 px-3 text-[11px] font-semibold flex-1"'
            + (cuentas.length === 0 ? ' disabled' : '') + '>'
            + '<span class="material-symbols-rounded icon-xs">check</span>'
            + '<span>Aceptar y registrar</span>'
            + '</button>'
            + '<button type="button" data-doc-editar class="btn-pill btn-pill-tonal h-8 px-2.5 text-[11px] font-semibold"'
            + (cuentas.length === 0 ? ' disabled' : '') + '>'
            + '<span class="material-symbols-rounded icon-xs">edit</span>'
            + '<span>Editar en modal</span>'
            + '</button>'
            + '<button type="button" data-doc-denegar class="btn-pill btn-pill-tonal h-8 px-2.5 text-[11px] font-semibold">'
            + '<span class="material-symbols-rounded icon-xs">close</span>'
            + '<span>Denegar</span>'
            + '</button>'
            + '</div>';

        const leerCampos = () => ({
            concepto: (card.querySelector('[data-doc-concepto]')?.value || '').trim(),
            importe: card.querySelector('[data-doc-importe]')?.value || '',
            tipo: card.querySelector('[data-doc-tipo]')?.value || 'GASTO',
            categoria: card.querySelector('[data-doc-categoria]')?.value || 'OTROS',
            fecha: card.querySelector('[data-doc-fecha]')?.value || hoyISO,
            cuentaId: card.querySelector('[data-doc-cuenta]')?.value || ''
        });

        const bloquearTarjeta = (aceptado) => {
            card.classList.add('is-resolved');
            card.querySelectorAll('input, select').forEach((el) => {
                el.disabled = true;
            });
            const accionesEl = card.querySelector('[data-doc-acciones]');
            if (accionesEl) {
                accionesEl.innerHTML = aceptado
                    ? '<span class="doc-validation-status is-accepted">'
                        + '<span class="material-symbols-rounded icon-xs icon-filled">check_circle</span>'
                        + '<span>Registrado</span>'
                        + '</span>'
                    : '<span class="doc-validation-status is-rejected">'
                        + '<span class="material-symbols-rounded icon-xs">close</span>'
                        + '<span>Descartado</span>'
                        + '</span>';
            }
        };

        const btnAceptar = card.querySelector('[data-doc-aceptar]');
        const btnEditar = card.querySelector('[data-doc-editar]');
        const btnDenegar = card.querySelector('[data-doc-denegar]');
        const errEl = card.querySelector('[data-doc-error]');

        if (btnAceptar) {
            btnAceptar.addEventListener('click', async () => {
                const datos = leerCampos();
                const importeNum = Number(datos.importe);
                if (!datos.cuentaId) {
                    if (errEl) {
                        errEl.textContent = 'Crea o selecciona una cuenta destino antes de registrar.';
                        errEl.classList.remove('hidden');
                    }
                    return;
                }
                if (!datos.concepto || !Number.isFinite(importeNum) || importeNum <= 0) {
                    if (errEl) {
                        errEl.textContent = 'Revisa que el concepto y el importe sean válidos.';
                        errEl.classList.remove('hidden');
                    }
                    return;
                }
                if (errEl) {
                    errEl.textContent = '';
                    errEl.classList.add('hidden');
                }
                btnAceptar.disabled = true;

                try {
                    const res = await fetch('/api/finanzas/transacciones', {
                        method: 'POST',
                        headers: obtenerCabecerasCsrf({
                            'Content-Type': 'application/json',
                            Accept: 'application/json'
                        }),
                        body: JSON.stringify({
                            cuentaId: datos.cuentaId,
                            concepto: datos.concepto,
                            importe: importeNum,
                            tipo: datos.tipo,
                            categoria: datos.categoria,
                            fecha: datos.fecha
                        })
                    });

                    if (!res.ok) {
                        let msg = 'No se pudo registrar el movimiento.';
                        try {
                            const errBody = await res.json();
                            if (errBody && errBody.message) msg = errBody.message;
                        } catch (_) { /* ignorar */ }
                        if (errEl) {
                            errEl.textContent = msg;
                            errEl.classList.remove('hidden');
                        }
                        btnAceptar.disabled = false;
                        return;
                    }

                    try {
                        triggerDistortionWave({
                            container: card,
                            originButton: btnAceptar,
                            onPeak: () => bloquearTarjeta(true)
                        });
                    } catch (_) {
                        bloquearTarjeta(true);
                    }
                    await refrescarCuentasEnVivo();
                    cargarResumenFinanciero();
                    mostrarToast('Movimiento registrado desde el documento.', 'success', 3800);
                } catch (_) {
                    if (errEl) {
                        errEl.textContent = 'Error de conexión al guardar el movimiento.';
                        errEl.classList.remove('hidden');
                    }
                    btnAceptar.disabled = false;
                }
            });
        }

        if (btnEditar) {
            btnEditar.addEventListener('click', () => {
                const datos = leerCampos();
                cerrarPanel();
                abrirModalConExtraccion(datos, datos.cuentaId);
            });
        }

        if (btnDenegar) {
            btnDenegar.addEventListener('click', () => {
                bloquearTarjeta(false);
                mostrarToast('Propuesta descartada sin modificar tus saldos.', 'info', 3000);
            });
        }

        return card;
    }

    async function enviarDocumentoAdjunto(file, nota) {
        quitarPlaceholderSiExiste();
        mostrarVistaAsesor('chat');
        chatHistory.appendChild(crearBurbujaUsuario(nota, file.name || 'documento'));
        scrollAlFinal();

        setEstadoPensando(true, 'Lamna AI está leyendo tu documento...');

        const formData = new FormData();
        formData.append('archivo', file);
        if (nota) {
            formData.append('nota', nota);
        }
        formData.append('conversationId', currentConversationId);

        try {
            const response = await fetch('/api/chat/documento', {
                method: 'POST',
                headers: obtenerCabecerasCsrf({ Accept: 'application/json' }),
                body: formData
            });

            if (!response.ok) {
                let msg = 'No se pudo analizar el documento adjunto.';
                try {
                    const errBody = await response.json();
                    if (errBody && errBody.message) msg = errBody.message;
                } catch (_) { /* ignorar */ }
                const errBubble = crearBurbujaAsistente('');
                errBubble.innerHTML = '<span style="color: var(--md-negative);">' + escapeHtml(msg) + '</span>';
                chatHistory.appendChild(errBubble);
                scrollAlFinal();
                return;
            }

            const data = await response.json();
            if (data && data.conversationId) {
                currentConversationId = data.conversationId;
                sessionStorage.setItem(STORAGE_KEY, currentConversationId);
            }
            chatHistory.appendChild(crearTarjetaValidacionDocumento(data));
            cargarListaConversaciones();
            scrollAlFinal();
        } catch (_) {
            const errBubble = crearBurbujaAsistente('');
            errBubble.innerHTML = '<span style="color: var(--md-negative);">Error de conexión al enviar el documento.</span>';
            chatHistory.appendChild(errBubble);
            scrollAlFinal();
        } finally {
            setEstadoPensando(false, 'Lamna AI está analizando tu consulta...');
        }
    }

    if (btnAsesor) btnAsesor.addEventListener('click', abrirPanel);
    if (btnCerrar) btnCerrar.addEventListener('click', cerrarPanel);
    if (chatOverlay) chatOverlay.addEventListener('click', cerrarPanel);
    if (tabChatActivo) tabChatActivo.addEventListener('click', () => mostrarVistaAsesor('chat'));
    if (tabChatHistorial) tabChatHistorial.addEventListener('click', () => mostrarVistaAsesor('historial'));
    if (btnNuevaConversacion) btnNuevaConversacion.addEventListener('click', iniciarNuevaConversacion);

    if (listaConversaciones) {
        listaConversaciones.addEventListener('click', (e) => {
            const btnBorrar = e.target.closest('[data-borrar-conv-id]');
            if (btnBorrar) {
                e.stopPropagation();
                borrarConversacionPorId(btnBorrar.dataset.borrarConvId);
                return;
            }
            const item = e.target.closest('[data-abrir-conv-id]');
            if (item) {
                abrirConversacionGuardada(item.dataset.abrirConvId);
            }
        });
        listaConversaciones.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            if (e.target.closest('button')) return;
            const item = e.target.closest('[data-abrir-conv-id]');
            if (item) {
                e.preventDefault();
                abrirConversacionGuardada(item.dataset.abrirConvId);
            }
        });
    }

    if (btnAdjuntar && inputArchivo) {
        btnAdjuntar.addEventListener('click', () => inputArchivo.click());
        inputArchivo.addEventListener('change', () => {
            const file = inputArchivo.files && inputArchivo.files[0];
            if (file) {
                seleccionarArchivoPendiente(file);
            }
        });
    }
    if (btnQuitarArchivo) {
        btnQuitarArchivo.addEventListener('click', limpiarArchivoPendiente);
    }

    // Soporte para pegar capturas/fotos de tickets directamente desde el portapapeles
    panelAsesor.addEventListener('paste', (e) => {
        const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
        const archivoItem = items.find((item) => item.kind === 'file');
        if (!archivoItem) {
            return;
        }
        const file = archivoItem.getAsFile();
        if (file) {
            e.preventDefault();
            seleccionarArchivoPendiente(file);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !panelAsesor.classList.contains('translate-x-full')) {
            cerrarPanel();
        }
    });

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', () => {
            borrarConversacionPorId(currentConversationId);
        });
    }

    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const mensaje = chatInput ? chatInput.value.trim() : '';

        if (archivoPendiente) {
            const archivoAEnviar = archivoPendiente;
            limpiarArchivoPendiente();
            if (chatInput) chatInput.value = '';
            enviarDocumentoAdjunto(archivoAEnviar, mensaje);
            return;
        }

        if (!mensaje) {
            return;
        }

        mostrarVistaAsesor('chat');
        quitarPlaceholderSiExiste();

        const modo = chatModo ? chatModo.value : 'ASESOR_FINANCIERO';
        chatInput.value = '';
        setEstadoPensando(true, 'Lamna AI está analizando tu consulta...');

        chatHistory.appendChild(crearBurbujaUsuario(mensaje, null));
        const aiBubble = crearBurbujaAsistente('');
        chatHistory.appendChild(aiBubble);
        scrollAlFinal();

        const eventSource = new EventSource(
            '/api/chat/stream?mensaje=' + encodeURIComponent(mensaje)
            + '&modo=' + encodeURIComponent(modo)
            + '&conversationId=' + encodeURIComponent(currentConversationId)
        );
        activeEventSource = eventSource;
        let rawMarkdown = '';
        let finalizado = false;
        let rafId = null;

        const pintarMarkdown = () => {
            rafId = null;
            aiBubble.innerHTML = renderizarMarkdownSeguro(rawMarkdown);
            scrollAlFinal();
        };

        const cerrarStream = (conError) => {
            if (finalizado) {
                return;
            }
            finalizado = true;
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            eventSource.close();
            if (activeEventSource === eventSource) {
                activeEventSource = null;
            }
            if (rawMarkdown) {
                aiBubble.innerHTML = renderizarMarkdownSeguro(rawMarkdown);
                cargarListaConversaciones();
            } else if (conError) {
                aiBubble.innerHTML =
                    '<span style="color: var(--md-negative);">No se pudo conectar con el modelo seleccionado. '
                    + 'Si elegiste Gemini, asegúrate de tener activo el perfil <code>gemini</code> y configurada <code>GEMINI_API_KEY</code>.</span>';
            }
            setEstadoPensando(false);
            scrollAlFinal();
        };

        eventSource.onmessage = (ev) => {
            rawMarkdown += ev.data;
            if (rafId === null) {
                rafId = window.requestAnimationFrame(pintarMarkdown);
            }
        };

        eventSource.addEventListener('done', () => {
            cerrarStream(false);
        });

        eventSource.onerror = () => {
            cerrarStream(true);
        };
    });
}

// =========================================================================
// 10. Modal de Transferencias entre Cuentas (ACID + Distortion Wave)
// =========================================================================
function inicializarModalTransferencia() {
    const btnAbrir = document.getElementById('btn-nueva-transferencia');
    const modal = document.getElementById('modal-transferencia');
    const modalInner = document.getElementById('modal-transferencia-inner');
    const form = document.getElementById('form-transferencia');
    const selectOrigen = document.getElementById('transferencia-origen');
    const selectDestino = document.getElementById('transferencia-destino');
    const inputImporte = document.getElementById('transferencia-importe');
    const inputFecha = document.getElementById('transferencia-fecha');
    const inputConcepto = document.getElementById('transferencia-concepto');
    const errorEl = document.getElementById('transferencia-error');
    const btnSubmit = document.getElementById('btn-submit-transferencia');

    const confirmWrap = document.getElementById('transferencia-confirmacion');
    const confirmBadge = document.getElementById('tr-confirm-badge');
    const confirmRuta = document.getElementById('tr-confirm-ruta');
    const confirmImporte = document.getElementById('tr-confirm-importe');
    const confirmMeta = document.getElementById('tr-confirm-meta');

    if (!modal || !form) {
        return;
    }

    let enviando = false;
    let cancelarOnda = null;
    let closeTimer = null;
    let refrescoPendiente = false;

    function mostrarError(msg) {
        if (!errorEl) return;
        if (msg) {
            errorEl.textContent = msg;
            errorEl.classList.remove('hidden');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
        }
    }

    function asegurarCuentasDistintas(cambioOrigen) {
        if (!selectOrigen || !selectDestino) return;
        const cuentas = obtenerCuentasActuales();
        if (cuentas.length < 2) return;
        if (selectOrigen.value === selectDestino.value) {
            const alternativa = cuentas.find((c) => String(c.id) !== String(selectOrigen.value));
            if (alternativa) {
                if (cambioOrigen) {
                    selectDestino.value = String(alternativa.id);
                } else {
                    selectOrigen.value = String(alternativa.id);
                }
            }
        }
    }

    function restaurarFormulario() {
        if (cancelarOnda) {
            cancelarOnda();
            cancelarOnda = null;
        }
        if (closeTimer) {
            window.clearTimeout(closeTimer);
            closeTimer = null;
        }
        enviando = false;
        mostrarError('');
        form.classList.remove('hidden');
        if (confirmWrap) confirmWrap.classList.add('hidden');
        if (confirmBadge) confirmBadge.classList.remove('is-confirmed');
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<span class="material-symbols-rounded icon-xs">swap_horiz</span><span>Transferir</span>';
        }
    }

    if (selectOrigen) {
        selectOrigen.addEventListener('change', () => asegurarCuentasDistintas(true));
    }
    if (selectDestino) {
        selectDestino.addEventListener('change', () => asegurarCuentasDistintas(false));
    }

    if (btnAbrir) {
        btnAbrir.addEventListener('click', () => {
            const cuentas = obtenerCuentasActuales();
            if (cuentas.length < 2) {
                mostrarToast('Necesitas al menos dos cuentas para realizar una transferencia.', 'info', 4000);
                return;
            }
            restaurarFormulario();
            const hoyISO = formatearFechaISO(new Date());
            if (inputFecha) {
                inputFecha.max = hoyISO;
                inputFecha.value = (estado.fecha && estado.fecha <= hoyISO) ? estado.fecha : hoyISO;
            }
            if (inputImporte) inputImporte.value = '';
            if (inputConcepto) inputConcepto.value = '';

            if (selectOrigen && selectDestino) {
                if (estado.cuentaId && cuentas.some((c) => String(c.id) === String(estado.cuentaId))) {
                    selectOrigen.value = String(estado.cuentaId);
                } else {
                    selectOrigen.value = String(cuentas[0].id);
                }
                const destinoDefault = cuentas.find((c) => String(c.id) !== String(selectOrigen.value));
                if (destinoDefault) {
                    selectDestino.value = String(destinoDefault.id);
                }
            }

            modal.showModal();
            if (inputImporte) {
                inputImporte.focus();
            }
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (enviando) return;

        const cuentaOrigenId = selectOrigen ? selectOrigen.value : '';
        const cuentaDestinoId = selectDestino ? selectDestino.value : '';
        const importe = inputImporte ? parseFloat(inputImporte.value) : NaN;
        const fecha = inputFecha ? inputFecha.value : formatearFechaISO(new Date());
        const concepto = inputConcepto ? inputConcepto.value.trim() : '';
        const hoyISO = formatearFechaISO(new Date());

        if (!cuentaOrigenId || !cuentaDestinoId) {
            mostrarError('Selecciona la cuenta de origen y la cuenta de destino.');
            return;
        }
        if (cuentaOrigenId === cuentaDestinoId) {
            mostrarError('La cuenta de origen y la cuenta de destino deben ser distintas.');
            return;
        }
        if (Number.isNaN(importe) || importe <= 0) {
            mostrarError('Introduce un importe válido mayor que 0.');
            return;
        }
        if (fecha && fecha > hoyISO) {
            mostrarError('La fecha de la transferencia no puede ser posterior a hoy.');
            return;
        }

        mostrarError('');
        enviando = true;
        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.textContent = 'Transfiriendo...';
        }

        try {
            const response = await fetch('/api/finanzas/transferencias', {
                method: 'POST',
                headers: obtenerCabecerasCsrf({
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                }),
                body: JSON.stringify({
                    cuentaOrigenId,
                    cuentaDestinoId,
                    importe: Number(importe.toFixed(2)),
                    concepto: concepto || null,
                    fecha: fecha || null
                })
            });

            if (!response.ok) {
                let msg = 'No se pudo realizar la transferencia.';
                try {
                    const err = await response.json();
                    if (err && err.message) msg = err.message;
                } catch (_) { /* ignorar */ }
                mostrarError(msg);
                mostrarToast(msg, 'error', 4500);
                enviando = false;
                if (btnSubmit) {
                    btnSubmit.disabled = false;
                    btnSubmit.innerHTML = '<span class="material-symbols-rounded icon-xs">swap_horiz</span><span>Transferir</span>';
                }
                return;
            }

            const nombreOrigen = selectOrigen.options[selectOrigen.selectedIndex]?.textContent || 'Origen';
            const nombreDestino = selectDestino.options[selectDestino.selectedIndex]?.textContent || 'Destino';
            if (confirmRuta) confirmRuta.textContent = nombreOrigen + ' → ' + nombreDestino;
            if (confirmImporte) confirmImporte.textContent = formatearEuros(importe);
            if (confirmMeta) confirmMeta.textContent = concepto || 'Saldos actualizados sin alterar KPIs';
            refrescoPendiente = true;

            cancelarOnda = triggerDistortionWave({
                container: modalInner,
                originButton: btnSubmit,
                onPeak: () => {
                    form.classList.add('hidden');
                    if (confirmWrap) confirmWrap.classList.remove('hidden');
                    requestAnimationFrame(() => {
                        if (confirmBadge) confirmBadge.classList.add('is-confirmed');
                    });
                },
                onComplete: () => {
                    cancelarOnda = null;
                    closeTimer = window.setTimeout(() => {
                        closeTimer = null;
                        if (modal.open) modal.close();
                    }, 550);
                }
            });
        } catch (_) {
            mostrarError('Error de conexión al realizar la transferencia.');
            enviando = false;
            if (btnSubmit) {
                btnSubmit.disabled = false;
                btnSubmit.innerHTML = '<span class="material-symbols-rounded icon-xs">swap_horiz</span><span>Transferir</span>';
            }
        }
    });

    modal.addEventListener('close', () => {
        const debeRefrescar = refrescoPendiente;
        refrescoPendiente = false;
        restaurarFormulario();
        if (debeRefrescar) {
            refrescarCuentasEnVivo();
            cargarResumenFinanciero();
            mostrarToast('Transferencia completada correctamente.', 'success', 3600);
        }
    });
}

// =========================================================================
// 11. Gestor de Categorías Personalizadas + Sincronización UI/Gráficos/IA
// =========================================================================
function inicializarGestorCategorias() {
    const btnAbrir = document.getElementById('btn-abrir-categorias');
    const modal = document.getElementById('modal-categorias');
    const form = document.getElementById('form-nueva-categoria');
    const inputNombre = document.getElementById('categoria-nombre');
    const inputIcono = document.getElementById('categoria-icono');
    const inputColor = document.getElementById('categoria-color');
    const iconoGrid = document.getElementById('categoria-icono-grid');
    const colorSwatches = document.getElementById('categoria-color-swatches');
    const errorEl = document.getElementById('categoria-form-error');
    const btnCrear = document.getElementById('btn-crear-categoria');
    const listaEl = document.getElementById('lista-categorias-usuario');
    const modalCategoriaChipsWrap = document.getElementById('modal-categoria-chips');

    function mostrarError(msg) {
        if (!errorEl) return;
        if (msg) {
            errorEl.textContent = msg;
            errorEl.classList.remove('hidden');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
        }
    }

    function actualizarIconosDisponiblesUI(iconos) {
        if (!iconoGrid || !Array.isArray(iconos) || iconos.length === 0) {
            return;
        }
        const iconoActual = (inputIcono && inputIcono.value) ? inputIcono.value : iconos[0];
        iconoGrid.innerHTML = iconos.map((ico) => {
            const activo = ico === iconoActual;
            return '<button type="button" class="icon-picker-btn' + (activo ? ' is-active' : '') + '"'
                + ' data-icono-valor="' + escapeHtml(ico) + '"'
                + ' aria-pressed="' + String(activo) + '"'
                + ' title="' + escapeHtml(ico) + '" aria-label="Icono ' + escapeHtml(ico) + '">'
                + '<span class="material-symbols-rounded icon-sm">' + escapeHtml(ico) + '</span>'
                + '</button>';
        }).join('');
    }

    function reconstruirUiCategorias(categorias) {
        if (!Array.isArray(categorias)) {
            return;
        }
        categoriasUsuarioActuales = categorias;

        // Actualizar diccionario en memoria + charts.js
        categorias.forEach((cat) => {
            if (!cat || !cat.clave) return;
            const clave = String(cat.clave).toUpperCase();
            CATEGORIAS_META[clave] = {
                icon: cat.icono || 'more_horiz',
                label: cat.nombre || cat.clave,
                color: cat.colorHex || '#94A3B8'
            };
        });
        registrarCategorias(categorias);

        // 1. Reconstruir Popover de filtros de categoría
        if (popoverCategoriasGrid) {
            popoverCategoriasGrid.innerHTML = categorias.map((cat) => {
                const activo = estado.categoria === cat.clave;
                return '<button type="button" class="popover-cat-item' + (activo ? ' is-active' : '') + '"'
                    + ' data-filtro-categoria="' + escapeHtml(cat.clave) + '"'
                    + ' aria-pressed="' + String(activo) + '">'
                    + '<span class="material-symbols-rounded icon-xs" style="color:' + escapeHtml(cat.colorHex || 'inherit') + ';">'
                    + escapeHtml(cat.icono || 'more_horiz') + '</span>'
                    + '<span class="truncate">' + escapeHtml(cat.nombre) + '</span>'
                    + '</button>';
            }).join('');
        }

        // 2. Reconstruir Chips del modal de transacciones
        if (modalCategoriaChipsWrap) {
            const inputCat = document.getElementById('transaccion-categoria');
            const actual = (inputCat && inputCat.value) ? inputCat.value : 'OTROS';
            modalCategoriaChipsWrap.innerHTML = categorias.map((cat) => {
                const activo = cat.clave === actual;
                return '<button type="button" class="m3-chip' + (activo ? ' is-active' : '') + '"'
                    + ' data-modal-categoria="' + escapeHtml(cat.clave) + '"'
                    + ' aria-pressed="' + String(activo) + '">'
                    + '<span class="material-symbols-rounded icon-xs">' + escapeHtml(cat.icono || 'more_horiz') + '</span>'
                    + '<span>' + escapeHtml(cat.nombre) + '</span>'
                    + '</button>';
            }).join('');
            sincronizarChipsCategoriaModal();
        }

        // 3. Reconstruir listado del modal gestor de categorías
        if (listaEl) {
            listaEl.innerHTML = categorias.map((cat) => {
                const accionHtml = cat.sistema
                    ? '<span class="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant opacity-50" title="Categoría base del sistema">'
                        + '<span class="material-symbols-rounded icon-xs">lock</span>'
                        + '</span>'
                    : '<button type="button" class="btn-tx-action btn-tx-delete"'
                        + ' data-eliminar-categoria-id="' + escapeHtml(cat.id) + '"'
                        + ' data-eliminar-categoria-nombre="' + escapeHtml(cat.nombre) + '"'
                        + ' data-eliminar-categoria-clave="' + escapeHtml(cat.clave) + '"'
                        + ' title="Eliminar categoría (sus movimientos pasarán a Otros)"'
                        + ' aria-label="Eliminar categoría ' + escapeHtml(cat.nombre) + '">'
                        + '<span class="material-symbols-rounded icon-xs">delete_outline</span>'
                        + '</button>';

                return '<div class="cat-manager-row">'
                    + '  <div class="flex items-center gap-2.5 min-w-0">'
                    + '    <span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-outline-variant" style="background-color:' + escapeHtml(cat.colorHex || '#38BDF8') + '22; color:' + escapeHtml(cat.colorHex || '#38BDF8') + ';">'
                    + '      <span class="material-symbols-rounded icon-sm">' + escapeHtml(cat.icono || 'more_horiz') + '</span>'
                    + '    </span>'
                    + '    <div class="min-w-0">'
                    + '      <p class="truncate text-xs font-semibold text-on-surface">' + escapeHtml(cat.nombre) + '</p>'
                    + '      <p class="text-[10px] text-on-surface-variant">' + (cat.sistema ? 'Sistema' : 'Personalizada') + '</p>'
                    + '    </div>'
                    + '  </div>'
                    + '  <div class="shrink-0">' + accionHtml + '</div>'
                    + '</div>';
            }).join('');
        }

        sincronizarControlesFiltro(true);
        if (transaccionesPeriodoActual.length > 0) {
            aplicarBusquedaYRenderizar();
        }
    }

    async function cargarCategoriasUsuario() {
        try {
            const response = await fetch('/api/finanzas/categorias', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) return;
            const data = await response.json();
            if (data && Array.isArray(data.iconosDisponibles)) {
                iconosDisponiblesActuales = data.iconosDisponibles;
                actualizarIconosDisponiblesUI(iconosDisponiblesActuales);
            }
            if (data && Array.isArray(data.categorias)) {
                reconstruirUiCategorias(data.categorias);
            }
        } catch (_) {
            // Fallback silencioso a las categorías renderizadas por SSR
        }
    }

    if (iconoGrid && inputIcono) {
        iconoGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-icono-valor]');
            if (!btn) return;
            const val = btn.dataset.iconoValor;
            inputIcono.value = val;
            iconoGrid.querySelectorAll('[data-icono-valor]').forEach((item) => {
                const activo = item === btn;
                item.classList.toggle('is-active', activo);
                item.setAttribute('aria-pressed', String(activo));
            });
        });
    }

    if (colorSwatches && inputColor) {
        colorSwatches.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-color-valor]');
            if (!btn) return;
            const val = btn.dataset.colorValor;
            inputColor.value = val;
            colorSwatches.querySelectorAll('[data-color-valor]').forEach((item) => {
                const activo = item === btn;
                item.classList.toggle('is-active', activo);
                item.setAttribute('aria-pressed', String(activo));
            });
        });
    }

    if (btnAbrir && modal) {
        btnAbrir.addEventListener('click', () => {
            mostrarError('');
            if (inputNombre) inputNombre.value = '';
            modal.showModal();
            cargarCategoriasUsuario();
            if (inputNombre) inputNombre.focus();
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nombre = inputNombre ? inputNombre.value.trim() : '';
            const icono = inputIcono ? inputIcono.value : 'more_horiz';
            const colorHex = inputColor ? inputColor.value : '#38BDF8';

            if (!nombre) {
                mostrarError('Escribe un nombre para la nueva categoría.');
                return;
            }
            mostrarError('');
            if (btnCrear) btnCrear.disabled = true;

            try {
                const response = await fetch('/api/finanzas/categorias', {
                    method: 'POST',
                    headers: obtenerCabecerasCsrf({
                        'Content-Type': 'application/json',
                        Accept: 'application/json'
                    }),
                    body: JSON.stringify({ nombre, icono, colorHex })
                });

                if (!response.ok) {
                    let msg = 'No se pudo crear la categoría.';
                    try {
                        const err = await response.json();
                        if (err && err.message) msg = err.message;
                    } catch (_) { /* ignorar */ }
                    mostrarError(msg);
                    return;
                }

                const creada = await response.json();
                if (inputNombre) inputNombre.value = '';
                await cargarCategoriasUsuario();
                mostrarToast('Categoría «' + (creada.nombre || nombre) + '» creada.', 'success', 3500);
            } catch (_) {
                mostrarError('Error de conexión al crear la categoría.');
            } finally {
                if (btnCrear) btnCrear.disabled = false;
            }
        });
    }

    if (listaEl) {
        listaEl.addEventListener('click', async (e) => {
            const btnDel = e.target.closest('[data-eliminar-categoria-id]');
            if (!btnDel) return;
            const id = btnDel.dataset.eliminarCategoriaId;
            const nombre = btnDel.dataset.eliminarCategoriaNombre || 'esta categoría';
            const clave = btnDel.dataset.eliminarCategoriaClave || '';
            btnDel.disabled = true;

            try {
                const response = await fetch('/api/finanzas/categorias/' + encodeURIComponent(id), {
                    method: 'DELETE',
                    headers: obtenerCabecerasCsrf({ Accept: 'application/json' })
                });
                if (!response.ok) {
                    let msg = 'No se pudo eliminar la categoría.';
                    try {
                        const err = await response.json();
                        if (err && err.message) msg = err.message;
                    } catch (_) { /* ignorar */ }
                    mostrarToast(msg, 'error', 4500);
                    btnDel.disabled = false;
                    return;
                }

                if (estado.categoria && estado.categoria === clave) {
                    estado.categoria = null;
                }
                delete CATEGORIAS_META[clave];
                await cargarCategoriasUsuario();
                cargarResumenFinanciero();
                mostrarToast('Categoría «' + nombre + '» eliminada (movimientos reasignados a Otros).', 'info', 4200);
            } catch (_) {
                mostrarToast('Error de conexión al eliminar la categoría.', 'error', 4500);
                btnDel.disabled = false;
            }
        });
    }

    // Carga inicial silenciosa de categorías del usuario
    cargarCategoriasUsuario();
}

// =========================================================================
// 12. Recordatorio Nocturno y Soporte PWA (Service Worker + Web Notifications)
// =========================================================================
function inicializarRecordatorioNocturno() {
    const STORAGE_KEY = 'lamna_recordatorio_nocturno';
    const wrap = document.getElementById('notif-popover-wrap');
    const btnBell = document.getElementById('btn-notificaciones');
    const badgeDot = document.getElementById('notif-badge-dot');
    const popover = document.getElementById('popover-notificaciones');
    const estadoHoyEl = document.getElementById('notif-estado-hoy');
    const toggleEl = document.getElementById('notif-recordatorio-toggle');
    const horaEl = document.getElementById('notif-recordatorio-hora');
    const avisoPermisoEl = document.getElementById('notif-permiso-aviso');
    const btnProbar = document.getElementById('btn-probar-recordatorio');
    const btnGastoHoy = document.getElementById('btn-registrar-gasto-hoy');

    let swRegistration = null;

    // Registrar Service Worker ligero y escuchar mensajes desde notificationclick
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then((reg) => { swRegistration = reg; })
            .catch(() => { /* Degradación limpia si no se puede registrar */ });

        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data && event.data.type === 'LAMNA_OPEN_NEW_EXPENSE') {
                abrirModalNuevaTransaccionConFecha('GASTO', formatearFechaISO(new Date()));
            }
        });
    }

    // Si se abrió /dashboard?accion=nuevo-gasto desde una notificación
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('accion') === 'nuevo-gasto') {
            params.delete('accion');
            const nuevaUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
            window.history.replaceState({}, '', nuevaUrl);
            window.setTimeout(() => {
                abrirModalNuevaTransaccionConFecha('GASTO', formatearFechaISO(new Date()));
            }, 350);
        }
    } catch (_) { /* ignorar */ }

    function leerConfig() {
        const defecto = { activo: false, hora: '21:30', ultimoDiaNotificado: null };
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defecto;
            const parsed = JSON.parse(raw);
            return {
                activo: Boolean(parsed.activo),
                hora: (typeof parsed.hora === 'string' && /^\d{2}:\d{2}$/.test(parsed.hora)) ? parsed.hora : '21:30',
                ultimoDiaNotificado: parsed.ultimoDiaNotificado || null
            };
        } catch (_) {
            return defecto;
        }
    }

    function guardarConfig(cfg) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch (_) { /* ignorar */ }
    }

    let config = leerConfig();
    if (toggleEl) toggleEl.checked = config.activo;
    if (horaEl) horaEl.value = config.hora;

    function estaPopoverAbiertoNotif() {
        return Boolean(popover && !popover.classList.contains('hidden'));
    }

    function cerrarPopoverNotif() {
        if (!popover || !estaPopoverAbiertoNotif()) return;
        popover.classList.add('hidden');
        if (btnBell) btnBell.setAttribute('aria-expanded', 'false');
    }

    function abrirPopoverNotif() {
        if (!popover || estaPopoverAbiertoNotif()) return;
        popover.classList.remove('hidden');
        if (btnBell) btnBell.setAttribute('aria-expanded', 'true');
        actualizarEstadoRecordatorioNocturno();
    }

    async function dispararNotificacionNativa(titulo, cuerpo) {
        if (typeof window.Notification === 'undefined' || Notification.permission !== 'granted') {
            return;
        }
        try {
            if (swRegistration && typeof swRegistration.showNotification === 'function') {
                await swRegistration.showNotification(titulo, {
                    body: cuerpo,
                    tag: 'lamna-recordatorio-diario',
                    data: { url: '/dashboard?accion=nuevo-gasto' }
                });
                return;
            }
            const notif = new Notification(titulo, {
                body: cuerpo,
                tag: 'lamna-recordatorio-diario'
            });
            notif.onclick = () => {
                window.focus();
                abrirModalNuevaTransaccionConFecha('GASTO', formatearFechaISO(new Date()));
                notif.close();
            };
        } catch (_) {
            // Fallback cubierto por el toast persistente en pantalla
        }
    }

    function lanzarAvisoRecordatorio(esPrueba = false) {
        const titulo = 'Lamna AI · Recordatorio diario';
        const cuerpo = esPrueba
            ? 'Aviso de prueba: así te recordaremos registrar tus gastos del día.'
            : 'Todavía no has registrado ningún movimiento hoy. ¿Quieres apuntar un gasto antes de terminar el día?';

        dispararNotificacionNativa(titulo, cuerpo);
        mostrarToast(cuerpo, 'info', 8000, {
            persistente: true,
            accion: {
                texto: 'Registrar gasto',
                onClick: () => abrirModalNuevaTransaccionConFecha('GASTO', formatearFechaISO(new Date()))
            }
        });
    }

    function comprobarDisparoNocturno() {
        if (!config.activo || movimientosHoyActual !== 0) {
            return;
        }
        const ahora = new Date();
        const hoyISO = formatearFechaISO(ahora);
        if (config.ultimoDiaNotificado === hoyISO) {
            return;
        }
        const horaActual = String(ahora.getHours()).padStart(2, '0') + ':' + String(ahora.getMinutes()).padStart(2, '0');
        if (horaActual >= config.hora) {
            config.ultimoDiaNotificado = hoyISO;
            guardarConfig(config);
            lanzarAvisoRecordatorio(false);
        }
    }

    actualizarEstadoRecordatorioNocturno = () => {
        const sinMovimientosHoy = movimientosHoyActual === 0;
        if (badgeDot) {
            badgeDot.classList.toggle('hidden', !(config.activo && sinMovimientosHoy));
        }
        if (estadoHoyEl) {
            if (movimientosHoyActual === null) {
                estadoHoyEl.textContent = 'Comprobando actividad de hoy...';
            } else if (movimientosHoyActual === 0) {
                estadoHoyEl.textContent = 'Sin movimientos registrados hoy';
            } else {
                estadoHoyEl.textContent = movimientosHoyActual
                    + (movimientosHoyActual === 1 ? ' movimiento hoy' : ' movimientos hoy');
            }
        }
        if (avisoPermisoEl) {
            if (typeof window.Notification === 'undefined') {
                avisoPermisoEl.textContent = 'Tu navegador no soporta notificaciones nativas; recibirás un aviso en pantalla.';
            } else if (Notification.permission === 'denied') {
                avisoPermisoEl.textContent = 'Permiso de notificaciones bloqueado en el navegador; te avisaremos en pantalla.';
            } else {
                avisoPermisoEl.textContent = config.activo
                    ? 'Activo a las ' + config.hora + ' si aún no registraste movimientos hoy.'
                    : 'Actívalo para recibir un aviso diario si olvidas anotar tus gastos.';
            }
        }
        comprobarDisparoNocturno();
    };

    if (btnBell && popover) {
        btnBell.addEventListener('click', (e) => {
            e.stopPropagation();
            if (estaPopoverAbiertoNotif()) {
                cerrarPopoverNotif();
            } else {
                abrirPopoverNotif();
            }
        });

        document.addEventListener('click', (e) => {
            if (estaPopoverAbiertoNotif() && wrap && !wrap.contains(e.target)) {
                cerrarPopoverNotif();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && estaPopoverAbiertoNotif()) {
                cerrarPopoverNotif();
                btnBell.focus();
            }
        });
    }

    if (toggleEl) {
        toggleEl.addEventListener('change', async () => {
            config.activo = Boolean(toggleEl.checked);
            if (config.activo && typeof window.Notification !== 'undefined' && Notification.permission === 'default') {
                try {
                    await Notification.requestPermission();
                } catch (_) { /* ignorar */ }
            }
            guardarConfig(config);
            actualizarEstadoRecordatorioNocturno();
            mostrarToast(
                config.activo
                    ? 'Recordatorio nocturno activado para las ' + config.hora + '.'
                    : 'Recordatorio nocturno desactivado.',
                'info',
                3200
            );
        });
    }

    if (horaEl) {
        horaEl.addEventListener('change', () => {
            if (horaEl.value && /^\d{2}:\d{2}$/.test(horaEl.value)) {
                config.hora = horaEl.value;
                guardarConfig(config);
                actualizarEstadoRecordatorioNocturno();
            }
        });
    }

    if (btnProbar) {
        btnProbar.addEventListener('click', async () => {
            if (typeof window.Notification !== 'undefined' && Notification.permission === 'default') {
                try {
                    await Notification.requestPermission();
                } catch (_) { /* ignorar */ }
            }
            cerrarPopoverNotif();
            lanzarAvisoRecordatorio(true);
        });
    }

    if (btnGastoHoy) {
        btnGastoHoy.addEventListener('click', () => {
            cerrarPopoverNotif();
            abrirModalNuevaTransaccionConFecha('GASTO', formatearFechaISO(new Date()));
        });
    }

    actualizarEstadoRecordatorioNocturno();
    window.setInterval(comprobarDisparoNocturno, 60000);
}

// =========================================================================
// Arranque modular
// =========================================================================
function iniciar() {
    inicializarTema();
    inicializarFlashToasts();
    inicializarSpotlightTarjetas();
    inicializarAutoAnimate();
    inicializarFlatpickr();
    inicializarPopoverCategorias();
    inicializarEventosFiltros();
    inicializarModalesYCategorizacionIA();
    inicializarModalTransferencia();
    inicializarGestorCategorias();
    inicializarRecordatorioNocturno();
    inicializarAsesorIA();
    inicializarSincronizacionCuentasConjuntas();
    cambiarVistaPrincipal('resumen', true);
    sincronizarControlesFiltro(true);
    inicializarIndicadoresDeslizantes();
    inicializarMotion();
    initCharts({
        onCategoriaClick: (categoria) => alternarFiltroCategoria(categoria)
    });
    animarSaldoTotalInicial();
    refrescarCuentasEnVivo({ silencioso: true });
    cargarResumenFinanciero();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
} else {
    iniciar();
}
