import { PlaceholderView } from './PlaceholderView';

export function AnalyticsPage() {
  return (
    <PlaceholderView
      title="Análisis"
      subtitle="Distribución de gastos, ingresos y evolución por semana, mes o año"
      icon="bar_chart"
      phaseNote="Aquí se montarán las gráficas interactivas con Recharts conectadas a GET /api/v1/analytics en la Fase 4."
    />
  );
}
