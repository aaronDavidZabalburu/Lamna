// =========================================================================
// Lamna Charts · Módulo ES Chart.js 4.4 (Donut Pro + Evolución Temporal)
// =========================================================================

const CHART_JS_ESM_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/+esm';

export const CATEGORIAS_COLORES = {
    SUPERMERCADO: '#38BDF8',
    RESTAURANTES: '#818CF8',
    HOGAR: '#60A5FA',
    TRANSPORTE: '#2DD4BF',
    OCIO: '#A78BFA',
    SALUD: '#34D399',
    SUSCRIPCIONES: '#F472B6',
    ROPA: '#FBBF24',
    NOMINA: '#4ADE80',
    AHORRO: '#22D3EE',
    OTROS: '#94A3B8'
};

const CATEGORIAS_ETIQUETAS = {
    SUPERMERCADO: 'Supermercado',
    RESTAURANTES: 'Restaurantes',
    HOGAR: 'Hogar',
    TRANSPORTE: 'Transporte',
    OCIO: 'Ocio',
    SALUD: 'Salud',
    SUSCRIPCIONES: 'Suscripciones',
    ROPA: 'Ropa',
    NOMINA: 'Nómina',
    AHORRO: 'Ahorro',
    OTROS: 'Otros',
    TRANSFERENCIA: 'Transferencia'
};

const PALETA_DINAMICA = [
    '#38BDF8', '#818CF8', '#60A5FA', '#2DD4BF',
    '#A78BFA', '#34D399', '#F472B6', '#FBBF24', '#22D3EE'
];

export function registrarCategorias(listaCategorias) {
    if (!Array.isArray(listaCategorias)) {
        return;
    }
    listaCategorias.forEach((cat) => {
        if (!cat || !cat.clave) {
            return;
        }
        const clave = String(cat.clave).toUpperCase();
        if (cat.colorHex) {
            CATEGORIAS_COLORES[clave] = String(cat.colorHex);
        }
        if (cat.nombre) {
            CATEGORIAS_ETIQUETAS[clave] = String(cat.nombre);
        }
    });
    if (ultimoResumen) {
        updateCharts(ultimoResumen, ultimaCategoriaActiva);
    }
}

export function colorCategoria(codigo) {
    const clave = String(codigo || 'OTROS').toUpperCase();
    if (CATEGORIAS_COLORES[clave]) {
        return CATEGORIAS_COLORES[clave];
    }
    let hash = 0;
    for (let i = 0; i < clave.length; i++) {
        hash = ((hash << 5) - hash) + clave.charCodeAt(i);
        hash |= 0;
    }
    return PALETA_DINAMICA[Math.abs(hash) % PALETA_DINAMICA.length] || CATEGORIAS_COLORES.OTROS;
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const FORMATEADOR_EUROS = new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

const FORMATEADOR_DECIMAL_1 = new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1
});

function etiquetaCategoria(codigo) {
    return CATEGORIAS_ETIQUETAS[codigo] || codigo || 'Otros';
}

function escapeHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto == null ? '' : String(texto);
    return div.innerHTML;
}

function formatearEuros(valor, conSignoPositivo = false) {
    const num = Number(valor) || 0;
    const abs = FORMATEADOR_EUROS.format(Math.abs(num));
    if (num < 0) return '−' + abs + ' €';
    if (num > 0 && conSignoPositivo) return '+' + abs + ' €';
    return abs + ' €';
}

function formatearEjeYCompacto(valor) {
    const num = Number(valor) || 0;
    const abs = Math.abs(num);
    const signo = num < 0 ? '−' : '';
    if (abs === 0) return '0 €';
    if (abs >= 1000000) {
        return signo + FORMATEADOR_DECIMAL_1.format(abs / 1000000) + 'M €';
    }
    if (abs >= 1000) {
        return signo + FORMATEADOR_DECIMAL_1.format(abs / 1000) + 'k €';
    }
    return signo + FORMATEADOR_DECIMAL_1.format(abs) + ' €';
}

function formatearRangoCorto(fechaInicioISO, fechaFinISO) {
    if (!fechaInicioISO || !fechaFinISO) return '';
    const parse = (iso) => {
        const p = String(iso).split('-').map(Number);
        return p.length === 3 ? new Date(p[0], p[1] - 1, p[2]) : null;
    };
    const ini = parse(fechaInicioISO);
    const fin = parse(fechaFinISO);
    if (!ini || !fin) return '';
    const iniTxt = String(ini.getDate()).padStart(2, '0') + ' ' + MESES_CORTOS[ini.getMonth()];
    const finTxt = String(fin.getDate()).padStart(2, '0') + ' ' + MESES_CORTOS[fin.getMonth()] + ' ' + fin.getFullYear();
    return fechaInicioISO === fechaFinISO ? finTxt : iniTxt + ' – ' + finTxt;
}

function colorToRgba(color, alpha) {
    const limpio = String(color || '').trim();
    if (limpio.startsWith('#')) {
        let hex = limpio.slice(1);
        if (hex.length === 3) {
            hex = hex.split('').map((c) => c + c).join('');
        }
        const intVal = parseInt(hex, 16);
        if (!Number.isNaN(intVal)) {
            const r = (intVal >> 16) & 255;
            const g = (intVal >> 8) & 255;
            const b = intVal & 255;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
    }
    const rgbMatch = limpio.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
    if (rgbMatch) {
        return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
    }
    return limpio;
}

function leerTokensTema() {
    const styles = getComputedStyle(document.documentElement);
    const get = (varName, fallback) => {
        const val = styles.getPropertyValue(varName).trim();
        return val || fallback;
    };
    const esOscuro = document.documentElement.classList.contains('dark');
    return {
        esOscuro,
        surfaceContainer: get('--md-surface-container', esOscuro ? '#131519' : '#FFFFFF'),
        surfaceHigh: get('--md-surface-container-high', esOscuro ? '#1B1E24' : '#ECEEF2'),
        surfaceHighest: get('--md-surface-container-highest', esOscuro ? '#252932' : '#E2E5EC'),
        onSurface: get('--md-on-surface', esOscuro ? '#F2F4F7' : '#111318'),
        onSurfaceVariant: get('--md-on-surface-variant', esOscuro ? '#8E95A2' : '#5D6575'),
        outlineVariant: get('--md-outline-variant', esOscuro ? 'rgba(255,255,255,0.08)' : 'rgba(17,19,24,0.08)'),
        positive: get('--md-positive', esOscuro ? '#34D399' : '#059669'),
        negative: get('--md-negative', esOscuro ? '#F87171' : '#DC2626'),
        accent: get('--md-accent', esOscuro ? '#60A5FA' : '#2563EB')
    };
}

// =========================================================================
// Plugin de texto central para el Donut Pro
// =========================================================================
const donutCenterTextPlugin = {
    id: 'lamnaDonutCenterText',
    afterDatasetsDraw(chart) {
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data || meta.data.length === 0) return;

        const tokens = leerTokensTema();
        const centerX = (chartArea.left + chartArea.right) / 2;
        const centerY = (chartArea.top + chartArea.bottom) / 2;
        const label = chart.$lamnaCenterLabel || 'Gasto total';
        const totalTxt = chart.$lamnaCenterTotal || '0,00 €';

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = tokens.onSurfaceVariant;
        ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(label, centerX, centerY - 9);

        const fontSize = totalTxt.length > 11 ? 12.5 : (totalTxt.length > 9 ? 13.5 : 15);
        ctx.fillStyle = tokens.onSurface;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillText(totalTxt, centerX, centerY + 9);
        ctx.restore();
    }
};

// =========================================================================
// Estado del módulo gráfico (instancia única por canvas)
// =========================================================================
let ChartCtor = null;
let chartCargaPromise = null;
let donutChart = null;
let evolucionChart = null;

let onCategoriaClickCallback = null;
let ultimoResumen = null;
let ultimaCategoriaActiva = null;
let badgeListenerRegistrado = false;

// Referencias DOM de los sub-paneles
function obtenerDom() {
    return {
        canvasCategorias: document.getElementById('chart-categorias'),
        vacioCategorias: document.getElementById('chart-categorias-vacio'),
        leyendaCategorias: document.getElementById('chart-categorias-leyenda'),
        badgeCategoriaActiva: document.getElementById('chart-cat-badge-activa'),
        canvasEvolucion: document.getElementById('chart-evolucion'),
        vacioEvolucion: document.getElementById('chart-evolucion-vacio'),
        rangoEvolucion: document.getElementById('chart-evolucion-rango')
    };
}

async function cargarChartJs() {
    if (ChartCtor) {
        return ChartCtor;
    }
    if (typeof window !== 'undefined' && typeof window.Chart === 'function') {
        ChartCtor = window.Chart;
        return ChartCtor;
    }
    if (!chartCargaPromise) {
        chartCargaPromise = import(CHART_JS_ESM_URL)
            .then((mod) => {
                const C = mod.Chart || mod.default;
                if (C && Array.isArray(mod.registerables)) {
                    C.register(...mod.registerables);
                }
                ChartCtor = C || null;
                return ChartCtor;
            })
            .catch(() => null);
    }
    return chartCargaPromise;
}

function crearGradienteLinea(context, colorHex) {
    const { chart } = context;
    const { ctx, chartArea } = chart;
    if (!chartArea) {
        return colorToRgba(colorHex, 0.16);
    }
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, colorToRgba(colorHex, 0.24));
    gradient.addColorStop(1, colorToRgba(colorHex, 0.0));
    return gradient;
}

function construirInstanciasSiFaltan() {
    if (!ChartCtor) {
        return;
    }
    const dom = obtenerDom();
    const tokens = leerTokensTema();

    // 1. Instancia única del Donut Pro
    if (!donutChart && dom.canvasCategorias) {
        donutChart = new ChartCtor(dom.canvasCategorias, {
            type: 'doughnut',
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [],
                    borderColor: tokens.surfaceContainer,
                    borderWidth: 2,
                    borderRadius: 4,
                    hoverOffset: 6,
                    offset: []
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '72%',
                animation: {
                    duration: 420,
                    easing: 'easeOutQuart'
                },
                layout: {
                    padding: 6
                },
                onHover(event, elements) {
                    const target = event && event.native ? event.native.target : null;
                    if (target) {
                        target.style.cursor = elements && elements.length > 0 ? 'pointer' : 'default';
                    }
                },
                onClick(_event, elements) {
                    if (!elements || elements.length === 0 || !onCategoriaClickCallback) {
                        return;
                    }
                    const idx = elements[0].index;
                    const categorias = donutChart.$lamnaCategorias || [];
                    const catEnum = categorias[idx];
                    if (catEnum) {
                        onCategoriaClickCallback(catEnum);
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: tokens.surfaceHighest,
                        titleColor: tokens.onSurface,
                        bodyColor: tokens.onSurface,
                        borderColor: tokens.outlineVariant,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 10,
                        displayColors: true,
                        boxPadding: 5,
                        titleFont: {
                            family: '"Plus Jakarta Sans", system-ui, sans-serif',
                            size: 11,
                            weight: '600'
                        },
                        bodyFont: {
                            family: '"Plus Jakarta Sans", system-ui, sans-serif',
                            size: 11,
                            weight: '500'
                        },
                        callbacks: {
                            title(items) {
                                return items.length ? items[0].label : '';
                            },
                            label(ctx) {
                                const idx = ctx.dataIndex;
                                const detalles = donutChart.$lamnaDetalles || [];
                                const item = detalles[idx];
                                const importe = formatearEuros(ctx.parsed || 0);
                                const pct = item
                                    ? FORMATEADOR_DECIMAL_1.format(Number(item.porcentaje) || 0) + '%'
                                    : '';
                                return ` ${importe}${pct ? ' (' + pct + ')' : ''}`;
                            }
                        }
                    }
                }
            },
            plugins: [donutCenterTextPlugin]
        });
        donutChart.$lamnaCenterLabel = 'Gasto total';
        donutChart.$lamnaCenterTotal = '0,00 €';
        donutChart.$lamnaCategorias = [];
        donutChart.$lamnaDetalles = [];
    }

    // 2. Instancia única de Evolución Temporal (cambia in-place entre 'bar' y 'line')
    if (!evolucionChart && dom.canvasEvolucion) {
        evolucionChart = new ChartCtor(dom.canvasEvolucion, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Ingresos',
                        type: 'line',
                        data: [],
                        borderColor: tokens.positive,
                        backgroundColor: (ctx) => crearGradienteLinea(ctx, leerTokensTema().positive),
                        borderWidth: 2,
                        tension: 0.35,
                        fill: true,
                        pointRadius: 2,
                        pointHoverRadius: 5,
                        pointBackgroundColor: tokens.positive,
                        pointBorderColor: tokens.surfaceContainer,
                        pointBorderWidth: 1.5,
                        borderRadius: 6,
                        barPercentage: 0.7,
                        categoryPercentage: 0.65
                    },
                    {
                        label: 'Gastos',
                        type: 'line',
                        data: [],
                        borderColor: tokens.negative,
                        backgroundColor: (ctx) => crearGradienteLinea(ctx, leerTokensTema().negative),
                        borderWidth: 2,
                        tension: 0.35,
                        fill: true,
                        pointRadius: 2,
                        pointHoverRadius: 5,
                        pointBackgroundColor: tokens.negative,
                        pointBorderColor: tokens.surfaceContainer,
                        pointBorderWidth: 1.5,
                        borderRadius: 6,
                        barPercentage: 0.7,
                        categoryPercentage: 0.65
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 380,
                    easing: 'easeOutQuart'
                },
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                scales: {
                    x: {
                        offset: false,
                        grid: { display: false },
                        border: { display: false },
                        ticks: {
                            color: tokens.onSurfaceVariant,
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 7,
                            font: {
                                family: '"Plus Jakarta Sans", system-ui, sans-serif',
                                size: 10,
                                weight: '500'
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        border: { display: false },
                        grid: {
                            color: tokens.outlineVariant,
                            drawTicks: false
                        },
                        ticks: {
                            color: tokens.onSurfaceVariant,
                            maxTicksLimit: 4,
                            padding: 6,
                            font: {
                                family: '"Plus Jakarta Sans", system-ui, sans-serif',
                                size: 10,
                                weight: '500'
                            },
                            callback(val) {
                                return formatearEjeYCompacto(val);
                            }
                        }
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: tokens.surfaceHighest,
                        titleColor: tokens.onSurface,
                        bodyColor: tokens.onSurface,
                        footerColor: tokens.onSurfaceVariant,
                        borderColor: tokens.outlineVariant,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 10,
                        displayColors: true,
                        boxPadding: 5,
                        titleFont: {
                            family: '"Plus Jakarta Sans", system-ui, sans-serif',
                            size: 11,
                            weight: '600'
                        },
                        bodyFont: {
                            family: '"Plus Jakarta Sans", system-ui, sans-serif',
                            size: 11,
                            weight: '500'
                        },
                        footerFont: {
                            family: '"Plus Jakarta Sans", system-ui, sans-serif',
                            size: 11,
                            weight: '700'
                        },
                        callbacks: {
                            label(ctx) {
                                const val = Number(ctx.parsed && ctx.parsed.y) || 0;
                                return ` ${ctx.dataset.label}: ${formatearEuros(val)}`;
                            },
                            afterBody(items) {
                                if (!items || items.length === 0) return '';
                                let ing = 0;
                                let gas = 0;
                                items.forEach((it) => {
                                    if (it.datasetIndex === 0) ing = Number(it.parsed && it.parsed.y) || 0;
                                    if (it.datasetIndex === 1) gas = Number(it.parsed && it.parsed.y) || 0;
                                });
                                return `Balance: ${formatearEuros(ing - gas, true)}`;
                            }
                        }
                    }
                }
            }
        });
    }
}

function renderizarMiniLeyenda(gastosPorCategoria, categoriaActiva) {
    const { leyendaCategorias, badgeCategoriaActiva } = obtenerDom();

    if (badgeCategoriaActiva) {
        if (!badgeListenerRegistrado) {
            badgeListenerRegistrado = true;
            badgeCategoriaActiva.addEventListener('click', () => {
                if (ultimaCategoriaActiva && onCategoriaClickCallback) {
                    onCategoriaClickCallback(ultimaCategoriaActiva);
                }
            });
        }
        if (categoriaActiva) {
            badgeCategoriaActiva.innerHTML =
                '<span class="truncate max-w-[100px]">' + escapeHtml(etiquetaCategoria(categoriaActiva)) + '</span>'
                + '<span class="material-symbols-rounded" style="font-size:12px;">close</span>';
            badgeCategoriaActiva.title = 'Quitar filtro de ' + etiquetaCategoria(categoriaActiva);
            badgeCategoriaActiva.classList.remove('hidden');
        } else {
            badgeCategoriaActiva.classList.add('hidden');
        }
    }

    if (!leyendaCategorias) {
        return;
    }
    leyendaCategorias.innerHTML = '';

    if (!Array.isArray(gastosPorCategoria) || gastosPorCategoria.length === 0) {
        return;
    }

    const top3 = gastosPorCategoria.slice(0, 3);
    top3.forEach((item) => {
        const esActiva = Boolean(categoriaActiva && categoriaActiva === item.categoria);
        const color = colorCategoria(item.categoria);
        const pct = FORMATEADOR_DECIMAL_1.format(Number(item.porcentaje) || 0) + '%';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chart-mini-legend-item' + (esActiva ? ' is-active' : '');
        btn.setAttribute('aria-pressed', String(esActiva));
        btn.title = `${etiquetaCategoria(item.categoria)}: ${formatearEuros(item.total)} (${pct})`;
        btn.innerHTML =
            '<span class="inline-block h-2 w-2 rounded-full shrink-0" style="background-color:' + color + ';"></span>'
            + '<span class="truncate">' + escapeHtml(etiquetaCategoria(item.categoria)) + '</span>'
            + '<span class="tabular-nums font-semibold shrink-0">' + escapeHtml(pct) + '</span>';
        btn.addEventListener('click', () => {
            if (onCategoriaClickCallback) {
                onCategoriaClickCallback(item.categoria);
            }
        });
        leyendaCategorias.appendChild(btn);
    });
}

function aplicarEstilosTemaACharts() {
    const tokens = leerTokensTema();

    if (donutChart) {
        const ds = donutChart.data.datasets[0];
        if (ds) {
            ds.borderColor = tokens.surfaceContainer;
        }
        const tip = donutChart.options.plugins.tooltip;
        tip.backgroundColor = tokens.surfaceHighest;
        tip.titleColor = tokens.onSurface;
        tip.bodyColor = tokens.onSurface;
        tip.borderColor = tokens.outlineVariant;
    }

    if (evolucionChart) {
        const esBarras = evolucionChart.config.type === 'bar';
        const dsIng = evolucionChart.data.datasets[0];
        const dsGas = evolucionChart.data.datasets[1];

        if (dsIng) {
            dsIng.borderColor = tokens.positive;
            dsIng.pointBackgroundColor = tokens.positive;
            dsIng.pointBorderColor = tokens.surfaceContainer;
            dsIng.backgroundColor = esBarras
                ? colorToRgba(tokens.positive, 0.88)
                : (ctx) => crearGradienteLinea(ctx, leerTokensTema().positive);
        }
        if (dsGas) {
            dsGas.borderColor = tokens.negative;
            dsGas.pointBackgroundColor = tokens.negative;
            dsGas.pointBorderColor = tokens.surfaceContainer;
            dsGas.backgroundColor = esBarras
                ? colorToRgba(tokens.negative, 0.88)
                : (ctx) => crearGradienteLinea(ctx, leerTokensTema().negative);
        }

        const scales = evolucionChart.options.scales;
        scales.x.ticks.color = tokens.onSurfaceVariant;
        scales.y.ticks.color = tokens.onSurfaceVariant;
        scales.y.grid.color = tokens.outlineVariant;

        const tip = evolucionChart.options.plugins.tooltip;
        tip.backgroundColor = tokens.surfaceHighest;
        tip.titleColor = tokens.onSurface;
        tip.bodyColor = tokens.onSurface;
        tip.footerColor = tokens.onSurfaceVariant;
        tip.borderColor = tokens.outlineVariant;
    }
}

// =========================================================================
// API Pública exportada
// =========================================================================

/**
 * Inicializa Chart.js y prepara las instancias únicas de gráficos.
 * @param {{ onCategoriaClick?: (categoria: string) => void }} [options]
 */
export async function initCharts(options = {}) {
    onCategoriaClickCallback = typeof options.onCategoriaClick === 'function'
        ? options.onCategoriaClick
        : null;

    const ctor = await cargarChartJs();
    if (!ctor) {
        // Degradación limpia: mostrar estados vacíos si Chart.js CDN falló
        const dom = obtenerDom();
        if (dom.canvasCategorias) {
            dom.canvasCategorias.classList.add('opacity-0', 'pointer-events-none');
        }
        if (dom.vacioCategorias) {
            dom.vacioCategorias.classList.remove('hidden');
        }
        if (dom.canvasEvolucion) {
            dom.canvasEvolucion.classList.add('opacity-0', 'pointer-events-none');
        }
        if (dom.vacioEvolucion) {
            dom.vacioEvolucion.classList.remove('hidden');
        }
        return;
    }

    construirInstanciasSiFaltan();

    if (ultimoResumen) {
        updateCharts(ultimoResumen, ultimaCategoriaActiva);
    }
}

/**
 * Actualiza ambos gráficos in-place a partir del ResumenFinancieroDTO.
 * @param {Object} resumenDto
 * @param {string|null} [categoriaActiva]
 */
export function updateCharts(resumenDto, categoriaActiva = null) {
    if (!resumenDto) {
        return;
    }
    ultimoResumen = resumenDto;
    ultimaCategoriaActiva = categoriaActiva || null;

    const dom = obtenerDom();
    const gastos = Array.isArray(resumenDto.gastosPorCategoria) ? resumenDto.gastosPorCategoria : [];
    const evolucion = Array.isArray(resumenDto.evolucionTemporal) ? resumenDto.evolucionTemporal : [];
    const periodo = resumenDto.periodo || 'MES';

    // Actualizar etiqueta de rango en cabecera del gráfico temporal
    if (dom.rangoEvolucion) {
        const rangoTxt = formatearRangoCorto(resumenDto.fechaInicio, resumenDto.fechaFin);
        dom.rangoEvolucion.textContent = rangoTxt || 'Periodo activo';
    }

    // Siempre renderizamos la mini-leyenda aunque Chart.js aún esté cargando
    renderizarMiniLeyenda(gastos, ultimaCategoriaActiva);

    if (!ChartCtor) {
        return;
    }
    construirInstanciasSiFaltan();

    const tokens = leerTokensTema();

    // --- 1. Donut de Gastos por Categoría ---
    const sumaGastosCat = gastos.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
    const hayGastos = gastos.length > 0 && sumaGastosCat > 0;

    if (dom.canvasCategorias && dom.vacioCategorias) {
        dom.canvasCategorias.classList.toggle('opacity-0', !hayGastos);
        dom.canvasCategorias.classList.toggle('pointer-events-none', !hayGastos);
        dom.vacioCategorias.classList.toggle('hidden', hayGastos);
    }

    if (donutChart) {
        if (hayGastos) {
            const totalMostrar = Number(resumenDto.totalGastos) > 0 ? Number(resumenDto.totalGastos) : sumaGastosCat;
            const variosSegmentos = gastos.length > 1;
            donutChart.$lamnaCenterLabel = 'Gasto total';
            donutChart.$lamnaCenterTotal = formatearEuros(totalMostrar);
            donutChart.$lamnaCategorias = gastos.map((g) => g.categoria);
            donutChart.$lamnaDetalles = gastos;

            donutChart.data.labels = gastos.map((g) => etiquetaCategoria(g.categoria));
            const ds = donutChart.data.datasets[0];
            ds.data = gastos.map((g) => Number(g.total) || 0);
            ds.backgroundColor = gastos.map((g) => {
                const base = colorCategoria(g.categoria);
                if (ultimaCategoriaActiva && g.categoria !== ultimaCategoriaActiva) {
                    return colorToRgba(base, 0.35);
                }
                return base;
            });
            ds.borderColor = tokens.surfaceContainer;
            ds.borderWidth = variosSegmentos ? 2 : 0;
            ds.borderRadius = variosSegmentos ? 4 : 0;
            ds.offset = gastos.map((g) => (ultimaCategoriaActiva && g.categoria === ultimaCategoriaActiva ? 8 : 0));

            donutChart.update('active');
        } else {
            donutChart.$lamnaCenterTotal = '0,00 €';
            donutChart.$lamnaCategorias = [];
            donutChart.$lamnaDetalles = [];
            donutChart.data.labels = [];
            donutChart.data.datasets[0].data = [];
            donutChart.update('none');
        }
    }

    // --- 2. Evolución Temporal Ingresos vs. Gastos ---
    const hayActividad = evolucion.some(
        (p) => (Number(p.ingresos) || 0) > 0 || (Number(p.gastos) || 0) > 0
    );

    if (dom.canvasEvolucion && dom.vacioEvolucion) {
        dom.canvasEvolucion.classList.toggle('opacity-0', !hayActividad);
        dom.canvasEvolucion.classList.toggle('pointer-events-none', !hayActividad);
        dom.vacioEvolucion.classList.toggle('hidden', hayActividad);
    }

    if (evolucionChart) {
        if (hayActividad) {
            const esBarras = periodo === 'DIA' || periodo === 'SEMANA';
            const tipoGrafico = esBarras ? 'bar' : 'line';

            evolucionChart.config.type = tipoGrafico;
            evolucionChart.options.scales.x.offset = esBarras;
            evolucionChart.options.scales.x.ticks.maxTicksLimit = periodo === 'MES' ? 7 : 8;

            evolucionChart.data.labels = evolucion.map((p) => p.etiqueta);

            const dsIng = evolucionChart.data.datasets[0];
            dsIng.type = tipoGrafico;
            dsIng.data = evolucion.map((p) => Number(p.ingresos) || 0);
            dsIng.borderWidth = esBarras ? 0 : 2;
            dsIng.fill = !esBarras;
            dsIng.tension = 0.35;
            dsIng.pointRadius = esBarras ? 0 : 2;
            dsIng.pointHoverRadius = esBarras ? 0 : 5;
            dsIng.borderRadius = 6;
            dsIng.barPercentage = 0.7;
            dsIng.categoryPercentage = 0.65;

            const dsGas = evolucionChart.data.datasets[1];
            dsGas.type = tipoGrafico;
            dsGas.data = evolucion.map((p) => Number(p.gastos) || 0);
            dsGas.borderWidth = esBarras ? 0 : 2;
            dsGas.fill = !esBarras;
            dsGas.tension = 0.35;
            dsGas.pointRadius = esBarras ? 0 : 2;
            dsGas.pointHoverRadius = esBarras ? 0 : 5;
            dsGas.borderRadius = 6;
            dsGas.barPercentage = 0.7;
            dsGas.categoryPercentage = 0.65;

            aplicarEstilosTemaACharts();
            evolucionChart.update('active');
        } else {
            evolucionChart.data.labels = [];
            evolucionChart.data.datasets[0].data = [];
            evolucionChart.data.datasets[1].data = [];
            evolucionChart.update('none');
        }
    }
}

/**
 * Adapta colores, bordes, rejilla y tooltips al tema Claro/Oscuro activo sin recrear instancias.
 */
export function refreshChartsTheme() {
    if (!donutChart && !evolucionChart) {
        return;
    }
    aplicarEstilosTemaACharts();
    if (donutChart) {
        donutChart.update('none');
    }
    if (evolucionChart) {
        evolucionChart.update('none');
    }
}
