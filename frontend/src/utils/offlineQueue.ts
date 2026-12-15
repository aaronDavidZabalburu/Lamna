import { transactionsApi, type CreateTransactionRequest } from '@/api';

/**
 * Cola sin conexión (v3): si registras un movimiento sin red, se guarda
 * en el dispositivo y se envía solo cuando vuelve la conexión.
 */
const STORAGE_KEY = 'lamna:offlineQueue';

interface QueuedTransaction {
  id: string;
  payload: CreateTransactionRequest;
  queuedAt: string;
}

function readQueue(): QueuedTransaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedTransaction[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedTransaction[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Almacenamiento lleno o no disponible: no romper el registro
  }
  window.dispatchEvent(new CustomEvent('lamna:offline-queue-changed'));
}

export function pendingOfflineCount(): number {
  return readQueue().length;
}

export function enqueueOfflineTransaction(payload: CreateTransactionRequest): void {
  const queue = readQueue();
  queue.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payload,
    queuedAt: new Date().toISOString(),
  });
  writeQueue(queue);
}

let flushing = false;

/**
 * Envía los movimientos encolados uno a uno. Devuelve cuántos se
 * sincronizaron; si la red sigue caída, la cola se queda como está.
 */
export async function flushOfflineQueue(): Promise<number> {
  if (flushing || !navigator.onLine) return 0;
  const queue = readQueue();
  if (queue.length === 0) return 0;

  flushing = true;
  let synced = 0;
  try {
    for (const item of [...queue]) {
      try {
        await transactionsApi.create(item.payload);
        synced += 1;
        writeQueue(readQueue().filter((q) => q.id !== item.id));
      } catch {
        // Sin red o error del servidor: se reintenta en la próxima vuelta
        break;
      }
    }
  } finally {
    flushing = false;
  }
  return synced;
}
