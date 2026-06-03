import Link from "next/link";
import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  Calculator,
  ArrowUpDown,
  TrendingUp,
  Layers,
  LayoutGrid,
  Activity,
  Waves,
  Calendar,
} from "lucide-react";

const iconMap: Record<string, React.ElementType> = {
  BarChart3,
  Calculator,
  ArrowUpDown,
  TrendingUp,
  Layers,
  LayoutGrid,
  Activity,
  Waves,
  Calendar,
};

async function getCategoriesWithStats() {
  const categories = await prisma.category.findMany({
    include: {
      observations: {
        select: {
          result: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return categories.map((cat) => {
    const total = cat.observations.length;
    const playedOut = cat.observations.filter((o) => o.result === "played_out").length;
    const completed = cat.observations.filter((o) => o.result !== null).length;
    const successRate = completed > 0 ? (playedOut / completed) * 100 : 0;

    return {
      ...cat,
      stats: {
        total,
        playedOut,
        successRate,
      },
    };
  });
}

export default async function DataCollectorOverviewPage() {
  const categories = await getCategoriesWithStats();

  // Overall stats
  const totalObservations = categories.reduce((sum, c) => sum + c.stats.total, 0);
  const totalPlayedOut = categories.reduce((sum, c) => sum + c.stats.playedOut, 0);
  const overallSuccessRate =
    totalObservations > 0
      ? (totalPlayedOut / totalObservations) * 100
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Data Collector</h1>
        <p className="text-muted-foreground">
          Track market observations and analyze their success rates
        </p>
      </div>

      {/* Overall Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{totalObservations}</div>
            <p className="text-xs text-muted-foreground">Total Observations</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-profit">{totalPlayedOut}</div>
            <p className="text-xs text-muted-foreground">Played Out</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div
              className={`text-2xl font-bold ${
                overallSuccessRate >= 50 ? "text-profit" : "text-loss"
              }`}
            >
              {overallSuccessRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Overall Success Rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Categories Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => {
          const IconComponent = iconMap[category.icon || "Activity"] || Activity;

          return (
            <Link key={category.id} href={`/data-collector/${category.slug}`}>
              <Card className="h-full hover:bg-muted/50 transition-colors cursor-pointer">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <IconComponent className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg">{category.name}</CardTitle>
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {category.description}
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-2xl font-bold">{category.stats.total}</p>
                        <p className="text-xs text-muted-foreground">Observations</p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        category.stats.successRate >= 50 ? "default" : "secondary"
                      }
                      className={
                        category.stats.successRate >= 50
                          ? "bg-profit text-white"
                          : category.stats.total > 0
                          ? "bg-loss text-white"
                          : ""
                      }
                    >
                      {category.stats.total > 0
                        ? `${category.stats.successRate.toFixed(0)}%`
                        : "No data"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
