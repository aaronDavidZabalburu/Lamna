// =========================================================================
// Lamna Dashboard · ESM Modular Frontend (Obsidiana + Azul Glaciar + Motion)
// =========================================================================

import { triggerDistortionWave } from './distortion-wave.js';
import { initCharts, updateCharts, refreshChartsTheme, colorCategoria } from './charts.js';

const CATEGORIAS_META = {
    SUPERMERCADO: { icon: 'shopping_cart', label: 'Supermercado' },
    RESTAURANTES: { icon: 'restaurant', label: 'Restaurantes' },
    HOGAR: { icon: 'home', label: 'Hogar' },
    TRANSPORTE: { icon: 'directions_car', label: 'Transporte' },
    OCIO: { icon: 'confirmation_number', label: 'Ocio' },
    SALUD: { icon: 'medical_services', label: 'Salud' },
    SUSCRIPCIONES: { icon: 'subscriptions', label: 'Suscripciones' },
    ROPA: { icon: 'checkroom', label: 'Ropa' },
    NOMINA: { icon: 'payments', label: 'Nómina' },
    AHORRO: { icon: 'savings', label: 'Ahorro' },
    OTROS: { icon: 'category', label: 'Otros' }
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
    return CATEGORIAS_META[codigo] || { icon: 'category', label: codigo || 'Otros' };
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
let resumenAbortController = null;
let flatpickrInstancia = null;

// Callbacks de apertura de modales de transacción (conectados al inicializar modales)
let abrirModalEditarTransaccion = () => {};
let abrirModalEliminarTransaccion = () => {};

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

const cuentasCards = Array.from(document.querySelectorAll('[data-cuenta-id]'));
const cuentasContador = document.getElementById('cuentas-contador');
const cuentasFiltroEstado = document.getElementById('cuentas-filtro-estado');

const pulsoLider = document.getElementById('pulso-lider');
const pulsoBarra = document.getElementById('pulso-barra');
const pulsoLeyenda = document.getElementById('pulso-leyenda');

const feedContador = document.getElementById('feed-contador');
const segmentedTipo = document.getElementById('segmented-tipo');
const botonesFiltroTipo = Array.from(document.querySelectorAll('[data-filtro-tipo]'));

const popoverCategoriaWrap = document.getElementById('popover-categoria-wrap');
const btnPopoverCategoria = document.getElementById('btn-popover-categoria');
const labelFiltroCategoria = document.getElementById('label-filtro-categoria');
const popoverCategorias = document.getElementById('popover-categorias');
const itemsPopoverCategoria = Array.from(document.querySelectorAll('[data-filtro-categoria]'));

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

function inicializarIndicadoresDeslizantes() {
    const alinearTodos = () => {
        actualizarIndicadorDeslizante(segmentedPeriodo, true);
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
function mostrarToast(mensaje, tipo = 'info', duracionMs = 4000) {
    if (!toastContainer || !mensaje) {
        return;
    }
    const icono = tipo === 'success'
        ? 'check_circle'
        : (tipo === 'error' ? 'error' : 'info');

    const toast = document.createElement('div');
    toast.className = 'lamna-toast toast-' + tipo;
    toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    toast.innerHTML =
        '<span class="material-symbols-rounded icon-sm icon-filled">' + icono + '</span>'
        + '<span class="flex-1">' + escapeHtml(mensaje) + '</span>'
        + '<button type="button" class="inline-flex h-5 w-5 items-center justify-center rounded-full opacity-70 hover:opacity-100 transition" aria-label="Descartar aviso">'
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

    const btnCerrar = toast.querySelector('button');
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
    window.setTimeout(cerrarToast, duracionMs);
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

    itemsPopoverCategoria.forEach((item) => {
        item.addEventListener('click', () => {
            const valor = item.dataset.filtroCategoria || null;
            cerrarPopoverCategoria();
            if (valor === estado.categoria) {
                return;
            }
            estado.categoria = valor;
            sincronizarControlesFiltro(false);
            cargarResumenFinanciero();
        });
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
    cuentasCards.forEach((card) => {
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

    if (btnPopoverCategoria && labelFiltroCategoria) {
        const hayCategoria = Boolean(estado.categoria);
        btnPopoverCategoria.classList.toggle('is-active', hayCategoria);
        labelFiltroCategoria.textContent = hayCategoria
            ? metaCategoria(estado.categoria).label
            : 'Categoría';
    }

    itemsPopoverCategoria.forEach((item) => {
        const valor = item.dataset.filtroCategoria || null;
        const activo = valor === estado.categoria;
        item.classList.toggle('is-active', activo);
        item.setAttribute('aria-pressed', String(activo));
    });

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
    const meta = metaCategoria(tx.categoria);
    const esIngreso = tx.tipo === 'INGRESO';
    const colorImporte = esIngreso ? 'var(--md-positive)' : 'var(--md-negative)';
    const signo = esIngreso ? '+' : '−';
    const idSeguro = escapeHtml(tx.id);
    const conceptoSeguro = escapeHtml(tx.concepto);

    article.dataset.txId = String(tx.id);
    article.dataset.txSig = firmaTransaccion(tx);
    article.innerHTML =
        '<div class="flex items-center gap-3 min-w-0">'
        + '  <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-high border border-outline-variant text-on-surface">'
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
        + '    <button type="button" class="btn-tx-action" data-editar-tx-id="' + idSeguro + '" aria-label="Editar movimiento ' + conceptoSeguro + '" title="Editar movimiento">'
        + '      <span class="material-symbols-rounded icon-xs">edit</span>'
        + '    </button>'
        + '    <button type="button" class="btn-tx-action btn-tx-delete" data-eliminar-tx-id="' + idSeguro + '" aria-label="Eliminar movimiento ' + conceptoSeguro + '" title="Eliminar movimiento">'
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

async function refrescarCuentasEnVivo() {
    try {
        const response = await fetch('/api/finanzas/cuentas', {
            headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
            return;
        }
        const cuentas = await response.json();
        if (!Array.isArray(cuentas)) {
            return;
        }

        const saldoTotal = cuentas.reduce((acc, c) => acc + (Number(c.saldo) || 0), 0);
        if (kpiSaldoTotal) {
            animarImporte(kpiSaldoTotal, saldoTotal, {
                startVal: kpiValoresPrevios.saldoTotal,
                duration: 0.55
            });
            kpiValoresPrevios.saldoTotal = saldoTotal;
            kpiSaldoTotal.dataset.valor = String(saldoTotal);
        }

        if (cuentasContador) {
            cuentasContador.textContent = String(cuentas.length);
        }

        const porId = new Map(cuentas.map((c) => [String(c.id), c]));
        cuentasCards.forEach((card) => {
            const cuenta = porId.get(String(card.dataset.cuentaId));
            if (!cuenta) {
                return;
            }
            const saldoEl = card.querySelector('[data-cuenta-saldo]');
            if (saldoEl) {
                saldoEl.textContent = FORMATEADOR_NUM.format(Number(cuenta.saldo) || 0) + ' €';
            }
        });
    } catch (_) {
        // Fallback silencioso si falla el refresco de cuentas
    }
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
        actualizarKPIs(resumen);
        renderizarPulsoGasto(resumen.gastosPorCategoria);
        updateCharts(resumen, estado.categoria);
        aplicarBusquedaYRenderizar();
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

    cuentasCards.forEach((card) => {
        const alternarCuenta = () => {
            const cuentaId = card.dataset.cuentaId;
            if (!cuentaId) {
                return;
            }
            estado.cuentaId = (estado.cuentaId === cuentaId) ? null : cuentaId;
            sincronizarControlesFiltro(false);
            cargarResumenFinanciero();
        };

        card.addEventListener('click', (e) => {
            if (e.target.closest('.btn-eliminar-cuenta')) {
                return;
            }
            alternarCuenta();
        });

        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                if (e.target.closest('.btn-eliminar-cuenta')) {
                    return;
                }
                e.preventDefault();
                alternarCuenta();
            }
        });
    });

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
    const botonesEliminarCuenta = Array.from(document.querySelectorAll('[data-eliminar-cuenta-id]'));
    const botonesAbrirTransaccion = Array.from(document.querySelectorAll('[data-abrir-transaccion]'));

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
    const botonesModalTipo = Array.from(document.querySelectorAll('[data-modal-tipo]'));
    const chipsModalCategoria = Array.from(document.querySelectorAll('[data-modal-categoria]'));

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

    // Modal de eliminación segura de cuenta (stopPropagation para no filtrar cuenta)
    botonesEliminarCuenta.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!modalEliminarCuenta || !formEliminarCuenta) {
                return;
            }
            const id = btn.dataset.eliminarCuentaId;
            const nombre = btn.dataset.eliminarCuentaNombre || 'esta cuenta';
            if (!id) {
                return;
            }
            formEliminarCuenta.setAttribute('action', '/cuentas/' + encodeURIComponent(id) + '/eliminar');
            if (labelEliminarCuentaNombre) {
                labelEliminarCuentaNombre.textContent = nombre;
            }
            modalEliminarCuenta.showModal();
        });
    });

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
        const chipObjetivo = chipsModalCategoria.find((c) => c.dataset.modalCategoria === categoria)
            || chipsModalCategoria.find((c) => c.dataset.modalCategoria === 'OTROS');
        if (!chipObjetivo) {
            return false;
        }
        const categoriaFinal = chipObjetivo.dataset.modalCategoria;
        if (inputCategoria) {
            inputCategoria.value = categoriaFinal;
        }
        chipsModalCategoria.forEach((chip) => {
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

    chipsModalCategoria.forEach((chip) => {
        chip.addEventListener('click', () => seleccionarCategoriaModal(chip.dataset.modalCategoria, false));
    });

    // Apertura en modo CREACIÓN (+ Nuevo gasto / + Nuevo ingreso)
    botonesAbrirTransaccion.forEach((btn) => {
        btn.addEventListener('click', () => {
            abrirModalNuevaTransaccion(btn.dataset.abrirTransaccion || 'GASTO', false);
        });
    });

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
        const esIngreso = tx.tipo === 'INGRESO';
        const signo = esIngreso ? '+' : '−';

        if (labelEliminarTxConcepto) {
            labelEliminarTxConcepto.textContent = tx.concepto || 'Movimiento';
        }
        if (labelEliminarTxImporte) {
            labelEliminarTxImporte.textContent = signo + FORMATEADOR_NUM.format(Math.abs(Number(tx.importe) || 0)) + ' €';
            labelEliminarTxImporte.style.color = esIngreso ? 'var(--md-positive)' : 'var(--md-negative)';
        }
        if (labelEliminarTxCuenta) {
            labelEliminarTxCuenta.textContent = tx.cuentaNombre || 'Cuenta';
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
// 9. Panel lateral Asesor Financiero IA (SSE + CSRF DELETE)
// =========================================================================
function inicializarAsesorIA() {
    const panelAsesor = document.getElementById('panel-asesor');
    const chatOverlay = document.getElementById('chat-overlay');
    const btnAsesor = document.getElementById('btn-asesor');
    const btnCerrar = document.getElementById('btn-cerrar-asesor');
    const btnLimpiar = document.getElementById('btn-limpiar-historial');
    const chatHistory = document.getElementById('chat-history');
    const chatThinking = document.getElementById('chat-thinking');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatSubmit = document.getElementById('chat-submit');
    const chatModo = document.getElementById('chat-modo');

    if (!panelAsesor || !chatForm || !chatHistory) {
        return;
    }

    const STORAGE_KEY = 'lamna_conversation_id';
    let currentConversationId = sessionStorage.getItem(STORAGE_KEY) || generarUUID();
    sessionStorage.setItem(STORAGE_KEY, currentConversationId);
    let activeEventSource = null;

    function abrirPanel() {
        panelAsesor.classList.remove('translate-x-full');
        if (chatOverlay) {
            chatOverlay.classList.remove('hidden');
        }
        if (btnAsesor) {
            btnAsesor.setAttribute('aria-expanded', 'true');
        }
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

    function setEstadoPensando(pensando) {
        if (chatInput) chatInput.disabled = pensando;
        if (chatSubmit) chatSubmit.disabled = pensando;
        if (chatModo) chatModo.disabled = pensando;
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

    function restaurarPlaceholderChat() {
        chatHistory.innerHTML =
            '<div id="chat-placeholder" class="rounded-2xl bg-surface-container-high border border-outline-variant p-3.5 text-xs leading-relaxed text-on-surface-variant">'
            + 'Hola, soy <strong class="font-semibold text-on-surface">Lamna AI</strong>. '
            + 'Pregúntame sobre ahorro, presupuesto, cuentas conjuntas, categorización o inversión.'
            + '</div>';
    }

    if (btnAsesor) btnAsesor.addEventListener('click', abrirPanel);
    if (btnCerrar) btnCerrar.addEventListener('click', cerrarPanel);
    if (chatOverlay) chatOverlay.addEventListener('click', cerrarPanel);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !panelAsesor.classList.contains('translate-x-full')) {
            cerrarPanel();
        }
    });

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', () => {
            if (activeEventSource) {
                activeEventSource.close();
                activeEventSource = null;
                setEstadoPensando(false);
            }

            const csrfTokenMeta = document.querySelector("meta[name='_csrf']");
            const csrfHeaderMeta = document.querySelector("meta[name='_csrf_header']");
            const headers = {};
            if (csrfTokenMeta && csrfHeaderMeta) {
                headers[csrfHeaderMeta.content] = csrfTokenMeta.content;
            }

            fetch('/api/chat/' + encodeURIComponent(currentConversationId), {
                method: 'DELETE',
                headers: headers
            }).finally(() => {
                restaurarPlaceholderChat();
                currentConversationId = generarUUID();
                sessionStorage.setItem(STORAGE_KEY, currentConversationId);
                mostrarToast('Historial del asesor limpiado.', 'info', 3000);
            });
        });
    }

    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const mensaje = chatInput ? chatInput.value.trim() : '';
        if (!mensaje) {
            return;
        }

        const modo = chatModo ? chatModo.value : 'ASESOR_FINANCIERO';
        chatInput.value = '';
        setEstadoPensando(true);

        const userBubble = document.createElement('div');
        userBubble.className = 'ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-on-primary px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap';
        userBubble.textContent = mensaje;
        chatHistory.appendChild(userBubble);

        const aiBubble = document.createElement('div');
        aiBubble.className = 'mr-auto max-w-[88%] rounded-2xl rounded-bl-sm bg-surface-container-high border border-outline-variant text-on-surface px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap';
        chatHistory.appendChild(aiBubble);
        scrollAlFinal();

        const eventSource = new EventSource(
            '/api/chat/stream?mensaje=' + encodeURIComponent(mensaje)
            + '&modo=' + encodeURIComponent(modo)
            + '&conversationId=' + encodeURIComponent(currentConversationId)
        );
        activeEventSource = eventSource;
        let recibioFragmentos = false;

        eventSource.onmessage = (ev) => {
            recibioFragmentos = true;
            aiBubble.innerHTML += escapeHtml(ev.data);
            scrollAlFinal();
        };

        eventSource.onerror = () => {
            eventSource.close();
            activeEventSource = null;
            if (!recibioFragmentos && !aiBubble.innerHTML) {
                aiBubble.innerHTML =
                    '<span style="color: var(--md-negative);">No se pudo conectar con el modelo seleccionado. '
                    + 'Si elegiste Gemini, asegúrate de tener activo el perfil <code>gemini</code> y configurada <code>GEMINI_API_KEY</code>.</span>';
            }
            setEstadoPensando(false);
            scrollAlFinal();
        };
    });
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
    inicializarAsesorIA();
    sincronizarControlesFiltro(true);
    inicializarIndicadoresDeslizantes();
    inicializarMotion();
    initCharts({
        onCategoriaClick: (categoria) => alternarFiltroCategoria(categoria)
    });
    animarSaldoTotalInicial();
    cargarResumenFinanciero();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
} else {
    iniciar();
}
