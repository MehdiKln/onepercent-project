import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { MarketFlowsView } from "@/components/data-collector/market-flows-view";

async function getData() {
  const category = await prisma.category.findUnique({
    where: { slug: "market-flows" },
  });

  if (!category) return null;

  const observations = await prisma.observation.findMany({
    where: { categoryId: category.id },
    include: { images: true },
    orderBy: { date: "desc" },
  });

  const total = observations.length;
  const playedOut = observations.filter((o) => o.result === "played_out").length;
  const didNotPlay = observations.filter((o) => o.result === "did_not_play").length;
  const unclear = observations.filter((o) => o.result === "unclear").length;
  const pending = observations.filter((o) => !o.result).length;
  const successRate = total > 0 ? (playedOut / (total - pending)) * 100 : 0;

  return {
    category,
    observations,
    stats: {
      total,
      playedOut,
      didNotPlay,
      unclear,
      pending,
      successRate: isNaN(successRate) ? 0 : successRate,
    },
  };
}

export default async function MarketFlowsPage() {
  const data = await getData();

  if (!data) notFound();

  return (
    <MarketFlowsView
      category={data.category}
      observations={data.observations}
      stats={data.stats}
    />
  );
}
