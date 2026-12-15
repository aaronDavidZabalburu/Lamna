// Regenera los iconos PNG de la PWA desde logo-movil.svg.
// Se ejecuta en el build de Docker para que los PNG siempre coincidan
// con el logo SVG vigente.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const iconsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = readFileSync(join(iconsDir, 'logo-movil.svg'), 'utf8');

const salidas = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
];

for (const [nombre, size] of salidas) {
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
  writeFileSync(join(iconsDir, nombre), resvg.render().asPng());
  console.log(`Icono generado: ${nombre} (${size}px)`);
}
