(function () {
    'use strict';

    // =========================================================================
    // Metadatos de dominio y utilidades
    // =========================================================================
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

    const PALETA_SEGMENTOS = [
        'var(--cat-tone-1)',
        'var(--cat-tone-2)',
        'var(--cat-tone-3)',
        'var(--cat-tone-4)',
        'var(--cat-tone-5)',
        'var(--cat-tone-6)'
    ];

    const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const MESES_LARGOS = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    const FORMATEADOR_NUM = new Intl.NumberFormat('es-ES', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function metaCategoria(codigo) {
        return CATEGORIAS_META[codigo] || { icon: 'category', label: codigo || 'Otros' };
    }

    function escapeHtml(texto) {
        const div = document.createElement('div');
        div.textContent = texto == null ? '' : String(texto);
        return div.innerHTML;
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
    // Estado centralizado de filtros y KPIs
    // =========================================================================
    const estado = {
        periodo: 'MES',
        fecha: formatearFechaISO(new Date()),
        cuentaId: null,
        categoria: null,
        tipo: null
    };

    const kpiValoresPrevios = {
        ingresos: 0,
        gastos: 0,
        balanceNeto: 0
    };

    let resumenAbortController = null;
    let flatpickrInstancia = null;

    // =========================================================================
    // Referencias DOM
    // =========================================================================
    const dashboardBento = document.getElementById('dashboard-bento');
    const toastContainer = document.getElementById('toast-container');
    const flashData = document.getElementById('flash-data');

    const btnToggleTema = document.getElementById('btn-toggle-tema');
    const iconoTema = document.getElementById('icono-tema');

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
    const cuentasFiltroEstado = document.getElementById('cuentas-filtro-estado');

    const pulsoLider = document.getElementById('pulso-lider');
    const pulsoBarra = document.getElementById('pulso-barra');
    const pulsoLeyenda = document.getElementById('pulso-leyenda');

    const feedContador = document.getElementById('feed-contador');
    const btnLimpiarFiltros = document.getElementById('btn-limpiar-filtros');
    const botonesFiltroTipo = Array.from(document.querySelectorAll('[data-filtro-tipo]'));
    const chipsFiltroCategoria = Array.from(document.querySelectorAll('[data-filtro-categoria]'));
    const listaTransacciones = document.getElementById('lista-transacciones');
    const feedVacio = document.getElementById('feed-vacio');
    const feedVacioSubtitulo = document.getElementById('feed-vacio-subtitulo');

    // =========================================================================
    // 1. Sistema de Toasts flotantes en píldora
    // =========================================================================
    function mostrarToast(mensaje, tipo, duracionMs) {
        if (!toastContainer || !mensaje) {
            return;
        }
        const tipoSeguro = tipo || 'info';
        const duracion = typeof duracionMs === 'number' ? duracionMs : 4000;
        const icono = tipoSeguro === 'success'
            ? 'check_circle'
            : (tipoSeguro === 'error' ? 'error' : 'info');

        const toast = document.createElement('div');
        toast.className = 'lamna-toast toast-' + tipoSeguro;
        toast.setAttribute('role', tipoSeguro === 'error' ? 'alert' : 'status');
        toast.innerHTML =
            '<span class="material-symbols-rounded icon-sm icon-filled">' + icono + '</span>'
            + '<span class="flex-1">' + escapeHtml(mensaje) + '</span>'
            + '<button type="button" class="inline-flex h-6 w-6 items-center justify-center rounded-full opacity-70 hover:opacity-100 transition" aria-label="Descartar aviso">'
            + '<span class="material-symbols-rounded" style="font-size:16px;">close</span>'
            + '</button>';

        let eliminado = false;
        function cerrarToast() {
            if (eliminado) {
                return;
            }
            eliminado = true;
            toast.classList.add('is-leaving');
            window.setTimeout(function () {
                toast.remove();
            }, 220);
        }

        const btnCerrar = toast.querySelector('button');
        if (btnCerrar) {
            btnCerrar.addEventListener('click', cerrarToast);
        }

        toastContainer.appendChild(toast);
        window.setTimeout(cerrarToast, duracion);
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
    // 2. Tema Claro / Oscuro con soporte de preferencia del sistema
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
            btnToggleTema.addEventListener('click', function () {
                const siguienteOscuro = !document.documentElement.classList.contains('dark');
                document.documentElement.classList.toggle('dark', siguienteOscuro);
                try {
                    localStorage.setItem('lamna_theme', siguienteOscuro ? 'dark' : 'light');
                } catch (_) {
                    // Ignorar si localStorage no está disponible
                }
                sincronizarIconoTema();
            });
        }

        if (mediaDark && mediaDark.addEventListener) {
            mediaDark.addEventListener('change', function (e) {
                let temaManual = null;
                try {
                    temaManual = localStorage.getItem('lamna_theme');
                } catch (_) {
                    temaManual = null;
                }
                if (!temaManual) {
                    document.documentElement.classList.toggle('dark', e.matches);
                    sincronizarIconoTema();
                }
            });
        }
    }

    // =========================================================================
    // 3. Animación de importes con CountUp.js + fallback seguro
    // =========================================================================
    function animarImporte(elemento, valorFinal, opciones) {
        if (!elemento) {
            return;
        }
        const cfg = opciones || {};
        const inicio = Number(cfg.startVal || 0);
        const fin = Number(valorFinal) || 0;
        const mostrarSignoPositivo = Boolean(cfg.mostrarSignoPositivo);

        const CountUpCtor = window.countUp && window.countUp.CountUp;
        if (typeof CountUpCtor === 'function') {
            const prefix = (mostrarSignoPositivo && fin > 0) ? '+' : '';
            const instancia = new CountUpCtor(elemento, fin, {
                startVal: inicio,
                decimalPlaces: 2,
                duration: typeof cfg.duration === 'number' ? cfg.duration : 0.55,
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
            animarImporte(kpiSaldoTotal, valor, { startVal: 0, duration: 0.75 });
        }
    }

    // =========================================================================
    // 4. AutoAnimate para el feed de movimientos (import dinámico con fallback)
    // =========================================================================
    function inicializarAutoAnimate() {
        if (!listaTransacciones) {
            return;
        }
        import('https://cdn.jsdelivr.net/npm/@formkit/auto-animate@0.8.2/index.min.mjs')
            .then(function (modulo) {
                if (modulo && typeof modulo.default === 'function') {
                    modulo.default(listaTransacciones, { duration: 220, easing: 'ease-out' });
                }
            })
            .catch(function () {
                // Fallback silencioso si el CDN no está disponible
            });
    }

    // =========================================================================
    // 5. Navegación de periodo y Flatpickr (con fallback seguro)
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

    function desplazarFecha(delta) {
        const actual = parsearFechaISO(estado.fecha);
        let nuevaFecha;
        if (estado.periodo === 'DIA') {
            nuevaFecha = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + delta);
        } else if (estado.periodo === 'SEMANA') {
            nuevaFecha = new Date(actual.getFullYear(), actual.getMonth(), actual.getDate() + (delta * 7));
        } else {
            nuevaFecha = new Date(actual.getFullYear(), actual.getMonth() + delta, 1);
        }
        estado.fecha = formatearFechaISO(nuevaFecha);

        if (flatpickrInstancia) {
            flatpickrInstancia.setDate(estado.fecha, false);
        }
        actualizarEtiquetaFechaLocal();
        cargarResumenFinanciero();
    }

    function inicializarFlatpickr() {
        actualizarEtiquetaFechaLocal();

        if (typeof window.flatpickr === 'function' && inputFechaPicker) {
            const localeEs = (window.flatpickr.l10ns && window.flatpickr.l10ns.es)
                ? Object.assign({}, window.flatpickr.l10ns.es, { firstDayOfWeek: 1 })
                : { firstDayOfWeek: 1 };

            flatpickrInstancia = window.flatpickr(inputFechaPicker, {
                locale: localeEs,
                dateFormat: 'Y-m-d',
                defaultDate: estado.fecha,
                disableMobile: true,
                positionElement: btnFechaSelector || inputFechaPicker,
                onChange: function (_selectedDates, dateStr) {
                    if (dateStr && dateStr !== estado.fecha) {
                        estado.fecha = dateStr;
                        actualizarEtiquetaFechaLocal();
                        cargarResumenFinanciero();
                    }
                }
            });

            if (btnFechaSelector) {
                btnFechaSelector.addEventListener('click', function () {
                    flatpickrInstancia.open();
                });
            }
        } else if (btnFechaSelector && inputFechaPicker) {
            // Fallback nativo si Flatpickr CDN no cargó
            inputFechaPicker.type = 'date';
            inputFechaPicker.value = estado.fecha;
            inputFechaPicker.readOnly = false;
            btnFechaSelector.addEventListener('click', function () {
                if (typeof inputFechaPicker.showPicker === 'function') {
                    inputFechaPicker.showPicker();
                } else {
                    inputFechaPicker.focus();
                }
            });
            inputFechaPicker.addEventListener('change', function () {
                if (inputFechaPicker.value) {
                    estado.fecha = inputFechaPicker.value;
                    actualizarEtiquetaFechaLocal();
                    cargarResumenFinanciero();
                }
            });
        }

        if (btnFechaAnterior) {
            btnFechaAnterior.addEventListener('click', function () {
                desplazarFecha(-1);
            });
        }
        if (btnFechaSiguiente) {
            btnFechaSiguiente.addEventListener('click', function () {
                desplazarFecha(1);
            });
        }
    }

    // =========================================================================
    // 6. Sincronización visual de filtros y carga en vivo desde /api/finanzas/resumen
    // =========================================================================
    function tieneFiltrosActivos() {
        return Boolean(estado.cuentaId || estado.categoria || estado.tipo);
    }

    function sincronizarControlesFiltro() {
        botonesPeriodo.forEach(function (btn) {
            const activo = btn.dataset.periodo === estado.periodo;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });

        let nombreCuentaActiva = null;
        cuentasCards.forEach(function (card) {
            const activo = Boolean(estado.cuentaId && card.dataset.cuentaId === estado.cuentaId);
            card.classList.toggle('is-active', activo);
            card.setAttribute('aria-pressed', String(activo));
            if (activo) {
                nombreCuentaActiva = card.dataset.cuentaNombre || 'Cuenta seleccionada';
            }
        });

        if (cuentasFiltroEstado) {
            cuentasFiltroEstado.textContent = nombreCuentaActiva ? 'Filtro activo' : 'Pulsa para filtrar';
            cuentasFiltroEstado.classList.toggle('bg-primary-container', Boolean(nombreCuentaActiva));
            cuentasFiltroEstado.classList.toggle('text-on-primary-container', Boolean(nombreCuentaActiva));
            cuentasFiltroEstado.classList.toggle('bg-surface-container-high', !nombreCuentaActiva);
            cuentasFiltroEstado.classList.toggle('text-on-surface-variant', !nombreCuentaActiva);
        }

        if (heroFiltroCuentaBadge && heroFiltroCuentaNombre) {
            heroFiltroCuentaBadge.classList.toggle('hidden', !nombreCuentaActiva);
            if (nombreCuentaActiva) {
                heroFiltroCuentaNombre.textContent = nombreCuentaActiva;
            }
        }

        botonesFiltroTipo.forEach(function (btn) {
            const valor = btn.dataset.filtroTipo || null;
            const activo = valor === estado.tipo;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });

        chipsFiltroCategoria.forEach(function (chip) {
            const activo = Boolean(estado.categoria && chip.dataset.filtroCategoria === estado.categoria);
            chip.classList.toggle('is-active', activo);
            chip.setAttribute('aria-pressed', String(activo));
        });

        if (btnLimpiarFiltros) {
            btnLimpiarFiltros.classList.toggle('hidden', !tieneFiltrosActivos());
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
                '<span class="material-symbols-rounded icon-sm">donut_large</span>'
                + '<span>Sin gastos en este periodo</span>';

            const vacio = document.createElement('p');
            vacio.className = 'text-xs text-on-surface-variant';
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
            '<span class="material-symbols-rounded icon-sm icon-filled">' + escapeHtml(liderMeta.icon) + '</span>'
            + '<span class="font-semibold text-on-surface">' + escapeHtml(liderMeta.label) + '</span>'
            + '<span class="tabular-nums">' + escapeHtml(formatearEuros(lider.total)) + ' (' + escapeHtml(liderPct) + '%)</span>';

        const topCategorias = gastosPorCategoria.slice(0, 6);

        topCategorias.forEach(function (item, idx) {
            const meta = metaCategoria(item.categoria);
            const color = PALETA_SEGMENTOS[idx % PALETA_SEGMENTOS.length];
            const porcentaje = Math.max(0, Number(item.porcentaje) || 0);
            const pctTexto = porcentaje.toLocaleString('es-ES', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 1
            }) + '%';
            const esActiva = estado.categoria === item.categoria;
            const atenuada = Boolean(estado.categoria && !esActiva);

            // Segmento de la barra proporcional
            const seg = document.createElement('button');
            seg.type = 'button';
            seg.className = 'pulse-bar-segment' + (atenuada ? ' is-dimmed' : '');
            seg.style.flexBasis = porcentaje + '%';
            seg.style.flexGrow = String(porcentaje);
            seg.style.backgroundColor = color;
            seg.title = meta.label + ': ' + formatearEuros(item.total) + ' (' + pctTexto + ')';
            seg.setAttribute('aria-label', 'Filtrar por ' + meta.label + ' (' + pctTexto + ')');
            seg.addEventListener('click', function () {
                alternarFiltroCategoria(item.categoria);
            });
            pulsoBarra.appendChild(seg);

            // Píldora interactiva de leyenda
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = 'm3-chip text-xs' + (esActiva ? ' is-active' : '');
            pill.setAttribute('aria-pressed', String(esActiva));
            pill.innerHTML =
                '<span class="inline-block h-2.5 w-2.5 rounded-full shrink-0" style="background-color:' + color + ';"></span>'
                + '<span>' + escapeHtml(meta.label) + '</span>'
                + '<span class="tabular-nums font-semibold">' + escapeHtml(pctTexto) + '</span>';
            pill.title = formatearEuros(item.total) + ' · ' + item.cantidad + (item.cantidad === 1 ? ' movimiento' : ' movimientos');
            pill.addEventListener('click', function () {
                alternarFiltroCategoria(item.categoria);
            });
            pulsoLeyenda.appendChild(pill);
        });
    }

    function crearNodoTransaccion(tx) {
        const meta = metaCategoria(tx.categoria);
        const esIngreso = tx.tipo === 'INGRESO';
        const colorImporte = esIngreso ? 'var(--md-positive)' : 'var(--md-negative)';
        const signo = esIngreso ? '+' : '−';

        const article = document.createElement('article');
        article.className = 'tx-row';
        article.dataset.txId = tx.id;
        article.innerHTML =
            '<div class="flex items-center gap-3.5 min-w-0">'
            + '  <span class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface">'
            + '    <span class="material-symbols-rounded icon-sm">' + escapeHtml(meta.icon) + '</span>'
            + '  </span>'
            + '  <div class="min-w-0">'
            + '    <p class="truncate text-sm font-semibold text-on-surface">' + escapeHtml(tx.concepto) + '</p>'
            + '    <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-on-surface-variant">'
            + '      <span>' + escapeHtml(tx.cuentaNombre || 'Cuenta') + '</span>'
            + '      <span aria-hidden="true">·</span>'
            + '      <span class="tabular-nums">' + escapeHtml(formatearFechaHora(tx.fecha)) + '</span>'
            + '    </div>'
            + '  </div>'
            + '</div>'
            + '<div class="flex items-center gap-3 shrink-0">'
            + '  <span class="hidden md:inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 text-xs font-medium text-on-surface-variant">'
            +      escapeHtml(meta.label)
            + '  </span>'
            + '  <p class="text-sm sm:text-base font-bold tabular-nums" style="color:' + colorImporte + ';">'
            +      signo + escapeHtml(FORMATEADOR_NUM.format(Math.abs(Number(tx.importe) || 0))) + ' €'
            + '  </p>'
            + '</div>';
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
                feedVacioSubtitulo.textContent = tieneFiltrosActivos()
                    ? 'Ningún movimiento coincide con los filtros seleccionados.'
                    : 'No hay movimientos registrados en este periodo.';
            }
            return;
        }

        if (feedVacio) {
            feedVacio.classList.add('hidden');
        }

        // Reconciliación por data-tx-id para aprovechar FLIP de @formkit/auto-animate
        const existentes = new Map();
        Array.from(listaTransacciones.children).forEach(function (child) {
            if (child.dataset && child.dataset.txId) {
                existentes.set(child.dataset.txId, child);
            }
        });

        const nuevosIds = new Set(lista.map(function (t) { return String(t.id); }));

        // Eliminar los que salen
        Array.from(listaTransacciones.children).forEach(function (child) {
            const id = child.dataset ? child.dataset.txId : null;
            if (!id || !nuevosIds.has(id)) {
                child.remove();
            }
        });

        // Insertar o recolocar en orden
        lista.forEach(function (tx, index) {
            const id = String(tx.id);
            const nodo = existentes.get(id) || crearNodoTransaccion(tx);
            const actualEnPosicion = listaTransacciones.children[index];
            if (actualEnPosicion !== nodo) {
                listaTransacciones.insertBefore(nodo, actualEnPosicion || null);
            }
        });
    }

    function alternarFiltroCategoria(categoria) {
        estado.categoria = (estado.categoria === categoria) ? null : categoria;
        sincronizarControlesFiltro();
        cargarResumenFinanciero();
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
            actualizarKPIs(resumen);
            renderizarPulsoGasto(resumen.gastosPorCategoria);
            renderizarTransacciones(resumen.transacciones);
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
        botonesPeriodo.forEach(function (btn) {
            btn.addEventListener('click', function () {
                const nuevoPeriodo = btn.dataset.periodo;
                if (!nuevoPeriodo || nuevoPeriodo === estado.periodo) {
                    return;
                }
                estado.periodo = nuevoPeriodo;
                sincronizarControlesFiltro();
                actualizarEtiquetaFechaLocal();
                cargarResumenFinanciero();
            });
        });

        cuentasCards.forEach(function (card) {
            card.addEventListener('click', function () {
                const cuentaId = card.dataset.cuentaId;
                if (!cuentaId) {
                    return;
                }
                estado.cuentaId = (estado.cuentaId === cuentaId) ? null : cuentaId;
                sincronizarControlesFiltro();
                cargarResumenFinanciero();
            });
        });

        botonesFiltroTipo.forEach(function (btn) {
            btn.addEventListener('click', function () {
                const valor = btn.dataset.filtroTipo || null;
                if (valor === estado.tipo) {
                    return;
                }
                estado.tipo = valor;
                sincronizarControlesFiltro();
                cargarResumenFinanciero();
            });
        });

        chipsFiltroCategoria.forEach(function (chip) {
            chip.addEventListener('click', function () {
                const cat = chip.dataset.filtroCategoria;
                if (cat) {
                    alternarFiltroCategoria(cat);
                }
            });
        });

        if (btnLimpiarFiltros) {
            btnLimpiarFiltros.addEventListener('click', function () {
                estado.cuentaId = null;
                estado.categoria = null;
                estado.tipo = null;
                sincronizarControlesFiltro();
                cargarResumenFinanciero();
            });
        }
    }

    // =========================================================================
    // 7. Modales (Bottom Sheet en móvil), Chips de Categoría y Sugerir con IA
    // =========================================================================
    function inicializarModalesYCategorizacionIA() {
        const modalCuenta = document.getElementById('modal-cuenta');
        const modalTransaccion = document.getElementById('modal-transaccion');
        const btnNuevaCuenta = document.getElementById('btn-nueva-cuenta');
        const botonesAbrirTransaccion = Array.from(document.querySelectorAll('[data-abrir-transaccion]'));

        const inputTipo = document.getElementById('transaccion-tipo');
        const selectCuenta = document.getElementById('transaccion-cuenta');
        const inputImporte = document.getElementById('transaccion-importe');
        const inputConcepto = document.getElementById('transaccion-concepto');
        const inputCategoria = document.getElementById('transaccion-categoria');
        const botonesModalTipo = Array.from(document.querySelectorAll('[data-modal-tipo]'));
        const chipsModalCategoria = Array.from(document.querySelectorAll('[data-modal-categoria]'));

        const btnSugerirCategoria = document.getElementById('btn-sugerir-categoria');
        const btnSugerirTexto = document.getElementById('btn-sugerir-categoria-texto');
        const iaCategoriaFeedback = document.getElementById('ia-categoria-feedback');

        const FEEDBACK_BASE_CLASS = 'mt-3 rounded-2xl px-4 py-3 text-xs leading-relaxed';
        let categoriaAbortController = null;

        // Cierre común de todos los <dialog> por botón [data-close-dialog] y clic en backdrop
        document.querySelectorAll('dialog.lamna-dialog').forEach(function (dialog) {
            dialog.querySelectorAll('[data-close-dialog]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    dialog.close();
                });
            });
            dialog.addEventListener('click', function (e) {
                if (e.target === dialog) {
                    dialog.close();
                }
            });
        });

        if (btnNuevaCuenta && modalCuenta) {
            btnNuevaCuenta.addEventListener('click', function () {
                modalCuenta.showModal();
            });
        }

        function seleccionarTipoModal(tipo) {
            const valor = (tipo === 'INGRESO') ? 'INGRESO' : 'GASTO';
            if (inputTipo) {
                inputTipo.value = valor;
            }
            botonesModalTipo.forEach(function (btn) {
                const activo = btn.dataset.modalTipo === valor;
                btn.classList.toggle('is-active', activo);
                btn.setAttribute('aria-pressed', String(activo));
            });
        }

        function seleccionarCategoriaModal(categoria, animarBrillo) {
            const chipObjetivo = chipsModalCategoria.find(function (c) {
                return c.dataset.modalCategoria === categoria;
            });
            if (!chipObjetivo) {
                return false;
            }
            if (inputCategoria) {
                inputCategoria.value = categoria;
            }
            chipsModalCategoria.forEach(function (chip) {
                const activo = chip === chipObjetivo;
                chip.classList.toggle('is-active', activo);
                chip.setAttribute('aria-pressed', String(activo));
                chip.classList.remove('chip-ai-highlight');
            });
            if (animarBrillo) {
                // Forzar reflow para reiniciar animación en clics consecutivos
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

        function mostrarFeedbackExito(categoria, confianza, justificacion) {
            if (!iaCategoriaFeedback) {
                return;
            }
            const meta = metaCategoria(categoria);
            const pct = typeof confianza === 'number' && !Number.isNaN(confianza)
                ? Math.round(confianza * 100) + '% confianza'
                : '';

            iaCategoriaFeedback.className = FEEDBACK_BASE_CLASS + ' bg-primary-container text-on-primary-container';
            iaCategoriaFeedback.innerHTML =
                '<div class="flex flex-wrap items-center justify-between gap-2 font-semibold">'
                + '  <span class="inline-flex items-center gap-1.5">'
                + '    <span class="material-symbols-rounded icon-sm icon-filled">auto_awesome</span>'
                + '    <span>Sugerencia: ' + escapeHtml(meta.label) + '</span>'
                + '  </span>'
                + (pct ? '  <span class="rounded-full bg-surface-container/80 text-on-surface px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">' + escapeHtml(pct) + '</span>' : '')
                + '</div>'
                + (justificacion ? '<p class="mt-1.5 opacity-90">' + escapeHtml(justificacion) + '</p>' : '');
        }

        function mostrarFeedbackAviso(mensaje) {
            if (!iaCategoriaFeedback) {
                return;
            }
            iaCategoriaFeedback.className = FEEDBACK_BASE_CLASS + ' bg-surface-container-high text-on-surface-variant';
            iaCategoriaFeedback.textContent = mensaje;
        }

        botonesModalTipo.forEach(function (btn) {
            btn.addEventListener('click', function () {
                seleccionarTipoModal(btn.dataset.modalTipo);
            });
        });

        chipsModalCategoria.forEach(function (chip) {
            chip.addEventListener('click', function () {
                seleccionarCategoriaModal(chip.dataset.modalCategoria, false);
            });
        });

        botonesAbrirTransaccion.forEach(function (btn) {
            btn.addEventListener('click', function () {
                if (!modalTransaccion) {
                    return;
                }
                resetearFeedbackCategoria();
                seleccionarTipoModal(btn.dataset.abrirTransaccion || 'GASTO');
                seleccionarCategoriaModal('OTROS', false);

                if (estado.cuentaId && selectCuenta) {
                    const existe = Array.from(selectCuenta.options).some(function (opt) {
                        return opt.value === estado.cuentaId;
                    });
                    if (existe) {
                        selectCuenta.value = estado.cuentaId;
                    }
                }

                modalTransaccion.showModal();
                if (inputImporte) {
                    inputImporte.focus();
                }
            });
        });

        if (modalTransaccion) {
            modalTransaccion.addEventListener('close', resetearFeedbackCategoria);
        }

        if (btnSugerirCategoria) {
            btnSugerirCategoria.addEventListener('click', async function () {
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
    // 8. Panel lateral Asesor Financiero IA (SSE + CSRF DELETE sin onclick inline)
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
            if (chatInput) {
                chatInput.disabled = pensando;
            }
            if (chatSubmit) {
                chatSubmit.disabled = pensando;
            }
            if (chatModo) {
                chatModo.disabled = pensando;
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

        function restaurarPlaceholderChat() {
            chatHistory.innerHTML =
                '<div id="chat-placeholder" class="rounded-[20px] bg-surface-container-high p-4 text-sm leading-relaxed text-on-surface-variant">'
                + 'Hola, soy <strong class="font-semibold text-on-surface">Lamna AI</strong>. '
                + 'Pregúntame sobre ahorro, presupuesto, cuentas conjuntas, categorización o inversión.'
                + '</div>';
        }

        if (btnAsesor) {
            btnAsesor.addEventListener('click', abrirPanel);
        }
        if (btnCerrar) {
            btnCerrar.addEventListener('click', cerrarPanel);
        }
        if (chatOverlay) {
            chatOverlay.addEventListener('click', cerrarPanel);
        }
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !panelAsesor.classList.contains('translate-x-full')) {
                cerrarPanel();
            }
        });

        if (btnLimpiar) {
            btnLimpiar.addEventListener('click', function () {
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
                }).finally(function () {
                    restaurarPlaceholderChat();
                    currentConversationId = generarUUID();
                    sessionStorage.setItem(STORAGE_KEY, currentConversationId);
                    mostrarToast('Historial del asesor limpiado.', 'info', 3000);
                });
            });
        }

        chatForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const mensaje = chatInput ? chatInput.value.trim() : '';
            if (!mensaje) {
                return;
            }

            const modo = chatModo ? chatModo.value : 'ASESOR_FINANCIERO';
            chatInput.value = '';
            setEstadoPensando(true);

            // Burbuja del usuario
            const userBubble = document.createElement('div');
            userBubble.className = 'ml-auto max-w-[85%] rounded-[20px] rounded-br-md bg-primary text-on-primary px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap';
            userBubble.textContent = mensaje;
            chatHistory.appendChild(userBubble);

            // Burbuja de la IA (whitespace-pre-wrap para respetar saltos de línea y listas)
            const aiBubble = document.createElement('div');
            aiBubble.className = 'mr-auto max-w-[88%] rounded-[20px] rounded-bl-md bg-surface-container-high text-on-surface px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap';
            chatHistory.appendChild(aiBubble);
            scrollAlFinal();

            const eventSource = new EventSource(
                '/api/chat/stream?mensaje=' + encodeURIComponent(mensaje)
                + '&modo=' + encodeURIComponent(modo)
                + '&conversationId=' + encodeURIComponent(currentConversationId)
            );
            activeEventSource = eventSource;
            let recibioFragmentos = false;

            eventSource.onmessage = function (ev) {
                recibioFragmentos = true;
                aiBubble.innerHTML += escapeHtml(ev.data);
                scrollAlFinal();
            };

            eventSource.onerror = function () {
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
        inicializarAutoAnimate();
        inicializarFlatpickr();
        inicializarEventosFiltros();
        inicializarModalesYCategorizacionIA();
        inicializarAsesorIA();
        sincronizarControlesFiltro();
        animarSaldoTotalInicial();
        cargarResumenFinanciero();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
