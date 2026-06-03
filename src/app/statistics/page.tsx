import { MarketStatisticsDashboard } from "@/components/market-statistics/market-statistics-dashboard";

export default function StatisticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Statistics</h1>
        <p className="text-muted-foreground">
          Historical market performance analysis
        </p>
      </div>

      <MarketStatisticsDashboard />
    </div>
  );
}
