/**
 * Importador de extractos bancarios (v3): lee CSV, Excel y PDF del banco
 * y devuelve movimientos normalizados para la vista previa.
 * Probado con el PDF de BBVA (Fecha | Concepto | Importe | Saldo,
 * con línea de detalle «Fecha valor …»).
 */
export interface ParsedMovement {
  date: string; // yyyy-MM-dd
  concept: string;
  amount: number; // con signo: negativo = gasto
  balance?: number; // saldo tras el movimiento, si el extracto lo trae
}

export interface ParsedStatement {
  movements: ParsedMovement[];
  /** Saldo final según el extracto, si se ha podido detectar. */
  finalBalance: number | null;
}

/** Importe español: -1.234,56 € / 20,00 / -85.57 */
export function parseSpanishAmount(raw: string): number | null {
  const cleaned = raw.replace(/[€\s]/g, '').replace(/\+/g, '');
  if (!cleaned) return null;
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Fecha dd/mm/yyyy, dd-mm-yyyy o yyyy-MM-dd -> yyyy-MM-dd */
export function parseSpanishDate(raw: string): string | null {
  const value = raw.trim();
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const es = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (!es) return null;
  const day = es[1].padStart(2, '0');
  const month = es[2].padStart(2, '0');
  const year = es[3].length === 2 ? `20${es[3]}` : es[3];
  return `${year}-${month}-${day}`;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const DATE_HEADERS = ['fecha', 'f. valor', 'fecha valor', 'date'];
const CONCEPT_HEADERS = ['concepto', 'descripcion', 'descripción', 'movimiento', 'detalle'];
const AMOUNT_HEADERS = ['importe', 'cantidad', 'amount', 'cargo/abono'];

/** Filas tabulares (CSV o Excel) -> movimientos, detectando columnas. */
export function movementsFromRows(rows: string[][]): ParsedMovement[] {
  if (rows.length === 0) return [];

  // Buscar la fila de cabecera entre las primeras 10
  let headerIdx = -1;
  let dateCol = -1;
  let conceptCol = -1;
  let amountCol = -1;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const lower = rows[i].map((c) => c.toLowerCase().trim());
    const d = lower.findIndex((c) => DATE_HEADERS.some((h) => c.includes(h)));
    const c = lower.findIndex((cell) => CONCEPT_HEADERS.some((h) => cell.includes(h)));
    const a = lower.findIndex((cell) => AMOUNT_HEADERS.some((h) => cell.includes(h)));
    if (d >= 0 && a >= 0) {
      headerIdx = i;
      dateCol = d;
      conceptCol = c;
      amountCol = a;
      break;
    }
  }

  const movements: ParsedMovement[] = [];
  const start = headerIdx >= 0 ? headerIdx + 1 : 0;
  for (let i = start; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 2) continue;

    let date: string | null = null;
    let amount: number | null = null;
    let concept = '';

    if (headerIdx >= 0) {
      date = parseSpanishDate(row[dateCol] ?? '');
      amount = parseSpanishAmount(row[amountCol] ?? '');
      concept = conceptCol >= 0 ? (row[conceptCol] ?? '') : '';
    } else {
      // Sin cabecera: primera celda fecha, última numérica importe
      for (const cell of row) {
        if (!date) date = parseSpanishDate(cell);
      }
      for (let j = row.length - 1; j >= 0; j--) {
        const parsed = parseSpanishAmount(row[j]);
        if (parsed !== null && /[.,]/.test(row[j])) {
          amount = parsed;
          break;
        }
      }
      concept = row
        .filter((cell) => !parseSpanishDate(cell) && parseSpanishAmount(cell) === null)
        .sort((a, b) => b.length - a.length)[0] ?? '';
    }

    if (date && amount !== null && amount !== 0) {
      movements.push({
        date,
        concept: concept.replace(/\s+/g, ' ').trim() || 'Movimiento bancario',
        amount,
      });
    }
  }
  return movements;
}

export function parseCsvText(text: string): ParsedMovement[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const delimiter = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0)
    ? ';'
    : ',';
  return movementsFromRows(lines.map((l) => splitCsvLine(l, delimiter)));
}

/**
 * PDF tipo BBVA: líneas «dd/mm/yyyy  Concepto  -20,00 €  21,12 €»
 * seguidas de «Fecha valor dd/mm/yyyy  detalle». El detalle enriquece
 * el concepto cuando aporta (Bizum enviado/recibido, etc.).
 */
export function parsePdfText(text: string): ParsedMovement[] {
  const lines = text.split(/\r?\n/);
  const movements: ParsedMovement[] = [];
  const mainRe =
    /(\d{2}\/\d{2}\/\d{4})\s+(.+?)\s+(-?[\d.]+,\d{2})\s*€?\s+(-?[\d.]+,\d{2})\s*€?\s*$/;
  const detailRe = /Fecha valor\s+\d{2}\/\d{2}\/\d{4}\s+(.+)$/;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(mainRe);
    if (!match) continue;
    const date = parseSpanishDate(match[1]);
    const amount = parseSpanishAmount(match[3]);
    if (!date || amount === null || amount === 0) continue;

    let concept = match[2].replace(/\s+/g, ' ').trim();
    const detail = lines[i + 1]?.match(detailRe)?.[1]?.trim();
    if (detail && !/^pago con tarjeta$/i.test(detail)) {
      const cleanDetail = detail
        .replace(/^(ENVIADO|Recibido):\s*/i, '')
        .replace(/^sin concepto$/i, '')
        .trim();
      if (cleanDetail && !concept.toLowerCase().includes(cleanDetail.toLowerCase())) {
        concept = `${concept} · ${cleanDetail}`;
      }
    }
    movements.push({ date, concept, amount, balance: parseSpanishAmount(match[4]) ?? undefined });
  }
  return movements;
}

export async function parseStatementFile(file: File): Promise<ParsedStatement> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    return { movements: parseCsvText(await file.text()), finalBalance: null };
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });
    return {
      movements: movementsFromRows(rows.map((r) => r.map((c) => String(c ?? '')))),
      finalBalance: null,
    };
  }

  if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    let text = '';
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      // Reconstruir líneas agrupando por coordenada Y con tolerancia:
      // en el PDF de BBVA los importes van unos puntos por encima de la
      // fecha y el concepto, y sin tolerancia quedan en otra línea.
      const TOLERANCE = 6;
      const lineBuckets: { y: number; parts: { x: number; str: string }[] }[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = item.transform[5];
        const bucket = lineBuckets.find((b) => Math.abs(b.y - y) <= TOLERANCE);
        if (bucket) {
          bucket.parts.push({ x: item.transform[4], str: item.str });
        } else {
          lineBuckets.push({ y, parts: [{ x: item.transform[4], str: item.str }] });
        }
      }
      const pageLines = lineBuckets
        .sort((a, b) => b.y - a.y)
        .map((bucket) =>
          bucket.parts.sort((a, b) => a.x - b.x).map((p) => p.str).join('  '),
        );
      text += pageLines.join('\n') + '\n';
    }
    const movements = parsePdfText(text);
    // El extracto viene de más reciente a más antiguo: el saldo final es
    // el del movimiento con la fecha más alta.
    const latest = [...movements]
      .filter((m) => m.balance !== undefined)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    return { movements, finalBalance: latest?.balance ?? null };
  }

  throw new Error('Formato no soportado: usa CSV, Excel o PDF');
}
