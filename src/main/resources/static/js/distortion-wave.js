// =========================================================================
// Lamna · Efecto "Distortion Wave" nativo (Vanilla JS + SVG Filter)
// =========================================================================

const SVG_NS = 'http://www.w3.org/2000/svg';
const FILTER_ID = 'lamna-wave-filter';
const SVG_DEFS_ID = 'lamna-wave-svg-defs';
const TURBULENCE_ID = 'lamna-wave-turbulence';
const DISPLACEMENT_ID = 'lamna-wave-displacement';

const PULL_IN_MS = 110;
const WAVE_DURATION_MS = 510;
const TOTAL_DURATION_MS = 650;
const PEAK_THRESHOLD = 0.45;

function asegurarFiltroSvg() {
    let svg = document.getElementById(SVG_DEFS_ID);
    if (!svg) {
        svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('id', SVG_DEFS_ID);
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.style.position = 'fixed';
        svg.style.width = '0';
        svg.style.height = '0';
        svg.style.overflow = 'hidden';
        svg.style.pointerEvents = 'none';
        svg.style.visibility = 'hidden';

        const defs = document.createElementNS(SVG_NS, 'defs');
        const filter = document.createElementNS(SVG_NS, 'filter');
        filter.setAttribute('id', FILTER_ID);
        filter.setAttribute('x', '-12%');
        filter.setAttribute('y', '-12%');
        filter.setAttribute('width', '124%');
        filter.setAttribute('height', '124%');
        filter.setAttribute('color-interpolation-filters', 'sRGB');

        const turbulence = document.createElementNS(SVG_NS, 'feTurbulence');
        turbulence.setAttribute('id', TURBULENCE_ID);
        turbulence.setAttribute('type', 'fractalNoise');
        turbulence.setAttribute('baseFrequency', '0.012 0.055');
        turbulence.setAttribute('numOctaves', '2');
        turbulence.setAttribute('seed', '3');
        turbulence.setAttribute('result', 'noise');

        const displacement = document.createElementNS(SVG_NS, 'feDisplacementMap');
        displacement.setAttribute('id', DISPLACEMENT_ID);
        displacement.setAttribute('in', 'SourceGraphic');
        displacement.setAttribute('in2', 'noise');
        displacement.setAttribute('scale', '0');
        displacement.setAttribute('xChannelSelector', 'R');
        displacement.setAttribute('yChannelSelector', 'G');

        filter.appendChild(turbulence);
        filter.appendChild(displacement);
        defs.appendChild(filter);
        svg.appendChild(defs);
        document.body.appendChild(svg);
    }

    return {
        turbulence: document.getElementById(TURBULENCE_ID),
        displacement: document.getElementById(DISPLACEMENT_ID)
    };
}

function prefiereMovimientoReducido() {
    return Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

function ejecutarCrossfadeReducido({ container, onPeak, onComplete }) {
    let cancelado = false;
    let timer1 = null;
    let timer2 = null;

    if (!container) {
        if (typeof onPeak === 'function') onPeak();
        if (typeof onComplete === 'function') onComplete();
        return () => {};
    }

    const prevTransition = container.style.transition;
    container.style.transition = 'opacity 140ms ease';
    container.style.opacity = '0.2';

    timer1 = window.setTimeout(() => {
        if (cancelado) return;
        if (typeof onPeak === 'function') {
            onPeak();
        }
        container.style.transition = 'opacity 180ms ease';
        container.style.opacity = '1';

        timer2 = window.setTimeout(() => {
            if (cancelado) return;
            container.style.transition = prevTransition;
            container.style.opacity = '';
            if (typeof onComplete === 'function') {
                onComplete();
            }
        }, 190);
    }, 145);

    return () => {
        cancelado = true;
        if (timer1) window.clearTimeout(timer1);
        if (timer2) window.clearTimeout(timer2);
        container.style.transition = prevTransition;
        container.style.opacity = '';
    };
}

/**
 * Lanza el efecto Distortion Wave sobre un contenedor (ej. interior de un modal).
 *
 * @param {Object} options
 * @param {HTMLElement} options.container Contenedor objetivo sobre el que se aplica la onda.
 * @param {HTMLElement|null} [options.originButton] Botón desde el que nace la onda.
 * @param {Function} [options.onPeak] Callback al cruzar el ~45 % de altura (intercambio de vista).
 * @param {Function} [options.onComplete] Callback al finalizar y limpiar el filtro SVG.
 * @returns {Function} Función de cancelación segura.
 */
export function triggerDistortionWave({ container, originButton, onPeak, onComplete }) {
    if (!container) {
        if (typeof onPeak === 'function') onPeak();
        if (typeof onComplete === 'function') onComplete();
        return () => {};
    }

    if (prefiereMovimientoReducido()) {
        return ejecutarCrossfadeReducido({ container, onPeak, onComplete });
    }

    const { turbulence, displacement } = asegurarFiltroSvg();
    const containerRect = container.getBoundingClientRect();
    const width = Math.max(containerRect.width, 1);
    const height = Math.max(containerRect.height, 1);

    let originX = width * 0.78;
    let originY = height * 0.92;
    if (originButton && typeof originButton.getBoundingClientRect === 'function') {
        const btnRect = originButton.getBoundingClientRect();
        if (btnRect.width > 0 && btnRect.height > 0) {
            originX = Math.max(0, Math.min(width, (btnRect.left + btnRect.width / 2) - containerRect.left));
            originY = Math.max(0, Math.min(height, (btnRect.top + btnRect.height / 2) - containerRect.top));
        }
    }

    const originXRatio = originX / width;
    const tiltDeg = (originXRatio - 0.5) * -10;
    const pullRotateDeg = (originXRatio - 0.5) * 0.65;

    // Overlay de cresta luminosa con halo cromático
    const overlay = document.createElement('div');
    overlay.className = 'distortion-wave-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    const crest = document.createElement('div');
    crest.className = 'distortion-wave-crest';
    crest.style.setProperty('--wave-origin-x', Math.round(originXRatio * 100) + '%');

    const pulseOrigin = document.createElement('div');
    pulseOrigin.className = 'distortion-wave-origin';
    pulseOrigin.style.left = originX + 'px';
    pulseOrigin.style.top = originY + 'px';

    overlay.appendChild(pulseOrigin);
    overlay.appendChild(crest);
    container.appendChild(overlay);

    const prevTransformOrigin = container.style.transformOrigin;
    container.style.transformOrigin = Math.round(originX) + 'px ' + Math.round(originY) + 'px';
    container.style.willChange = 'transform, filter';

    let rafId = null;
    let peakDisparado = false;
    let finalizado = false;
    let filtroActivo = false;
    const inicio = performance.now();

    function limpiar() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (displacement) {
            displacement.setAttribute('scale', '0');
        }
        if (turbulence) {
            turbulence.setAttribute('baseFrequency', '0.012 0.055');
        }
        container.style.filter = '';
        container.style.transform = '';
        container.style.transformOrigin = prevTransformOrigin;
        container.style.willChange = '';
        overlay.remove();
    }

    function paso(ahora) {
        if (finalizado) {
            return;
        }
        const elapsed = ahora - inicio;

        if (elapsed < PULL_IN_MS) {
            // Fase 1: Pull-in (0–110 ms)
            const t = elapsed / PULL_IN_MS;
            const eased = 1 - Math.pow(1 - t, 2);
            const scale = 1 - (0.015 * eased);
            const ty = 3 * eased;
            const rot = pullRotateDeg * eased;
            container.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

            pulseOrigin.style.opacity = (0.75 * eased).toFixed(3);
            pulseOrigin.style.transform = `translate(-50%, -50%) scale(${(0.35 + eased * 0.9).toFixed(3)})`;
            crest.style.opacity = '0';
        } else if (elapsed < PULL_IN_MS + WAVE_DURATION_MS) {
            // Fase 2: Onda ascendente (110–620 ms)
            if (!filtroActivo) {
                container.style.filter = `url(#${FILTER_ID})`;
                filtroActivo = true;
            }

            const p = (elapsed - PULL_IN_MS) / WAVE_DURATION_MS;
            const eased = 1 - Math.pow(1 - p, 2.25);

            // Retorno suave del pull-in en los primeros ~45% del barrido
            const reboundT = Math.min(1, p / 0.45);
            const reboundEase = 1 - Math.pow(1 - reboundT, 3);
            const scale = 0.985 + (0.015 * reboundEase);
            const ty = 3 * (1 - reboundEase);
            const rot = pullRotateDeg * (1 - reboundEase);
            container.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

            // Escala de desplazamiento SVG en campana suave
            const bell = Math.sin(p * Math.PI);
            const dispScale = (bell * 20).toFixed(2);
            if (displacement) {
                displacement.setAttribute('scale', dispScale);
            }
            if (turbulence) {
                const freqY = (0.048 + bell * 0.022).toFixed(4);
                turbulence.setAttribute('baseFrequency', `0.012 ${freqY}`);
            }

            // Frente de onda subiendo desde el origen hacia la parte superior
            const startY = Math.max(originY, height * 0.88);
            const endY = -height * 0.24;
            const currentY = startY + (endY - startY) * eased;
            const currentTilt = tiltDeg * (1 - p * 0.55);

            crest.style.opacity = Math.min(1, bell * 1.15).toFixed(3);
            crest.style.transform = `translate3d(-50%, ${currentY.toFixed(1)}px, 0) rotate(${currentTilt.toFixed(2)}deg) scaleX(${(0.88 + eased * 0.28).toFixed(3)})`;

            pulseOrigin.style.opacity = Math.max(0, (1 - p * 2.4) * 0.65).toFixed(3);
            pulseOrigin.style.transform = `translate(-50%, -50%) scale(${(1.25 + p * 1.6).toFixed(3)})`;

            if (!peakDisparado && eased >= PEAK_THRESHOLD) {
                peakDisparado = true;
                if (typeof onPeak === 'function') {
                    onPeak();
                }
            }
        } else if (elapsed < TOTAL_DURATION_MS) {
            // Asentamiento final (620–650 ms): texto nítido
            if (filtroActivo) {
                container.style.filter = '';
                if (displacement) {
                    displacement.setAttribute('scale', '0');
                }
                filtroActivo = false;
            }
            container.style.transform = '';
            crest.style.opacity = '0';
            pulseOrigin.style.opacity = '0';
            if (!peakDisparado) {
                peakDisparado = true;
                if (typeof onPeak === 'function') {
                    onPeak();
                }
            }
        } else {
            finalizado = true;
            if (!peakDisparado) {
                peakDisparado = true;
                if (typeof onPeak === 'function') {
                    onPeak();
                }
            }
            limpiar();
            if (typeof onComplete === 'function') {
                onComplete();
            }
            return;
        }

        rafId = requestAnimationFrame(paso);
    }

    rafId = requestAnimationFrame(paso);

    return () => {
        if (finalizado) {
            return;
        }
        finalizado = true;
        limpiar();
    };
}
