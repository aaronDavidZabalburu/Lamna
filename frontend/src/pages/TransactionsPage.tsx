import { PlaceholderView } from './PlaceholderView';

export function TransactionsPage() {
  return (
    <PlaceholderView
      title="Movimientos"
      subtitle="Historial completo, búsqueda instantánea y filtros por cuenta o categoría"
      icon="receipt_long"
      phaseNote="Aquí se conectará el CRUD completo de transacciones y transferencias con paginación infinita y filtros sobre /api/v1/transactions en la Fase 4."
    />
  );
}
