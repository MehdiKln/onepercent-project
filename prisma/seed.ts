import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Seed default setups
  const setups = [
    {
      name: "Absorption/Exhaustion at Key Level",
      description: "Trading absorption or exhaustion patterns at significant support/resistance levels",
    },
    {
      name: "RTH Gap Play",
      description: "Trading gaps that occur at Regular Trading Hours open",
    },
    {
      name: "Trend Following EMA & Fibs + Divs",
      description: "Following trends using EMA, Fibonacci levels, and divergences",
    },
    {
      name: "Breakout",
      description: "Trading breakouts from consolidation patterns",
    },
    {
      name: "Mean Reversion",
      description: "Trading returns to mean/average prices",
    },
    {
      name: "Scalp",
      description: "Quick in-and-out trades for small profits",
    },
  ];

  for (const setup of setups) {
    await prisma.setup.upsert({
      where: { name: setup.name },
      update: {},
      create: setup,
    });
  }

  // Seed default categories for Data Collector
  const categories = [
    {
      name: "Volume Profiles",
      slug: "volume-profiles",
      description: "Volume distribution analysis at price levels",
      icon: "BarChart3",
    },
    {
      name: "Settlement & tValues",
      slug: "settlement-tvalues",
      description: "Settlement prices and statistical t-values analysis",
      icon: "Calculator",
    },
    {
      name: "RTH Gap",
      slug: "rth-gap",
      description: "Regular Trading Hours gap analysis",
      icon: "ArrowUpDown",
    },
    {
      name: "Divs CVD/RSI",
      slug: "divs-cvd-rsi",
      description: "Divergences on Cumulative Volume Delta and RSI",
      icon: "TrendingUp",
    },
    {
      name: "TPO",
      slug: "tpo",
      description: "Time Price Opportunity / Market Profile analysis",
      icon: "LayoutGrid",
    },
    {
      name: "Market Flows",
      slug: "market-flows",
      description: "Heatmaps, resting orders, spot/perps divergences",
      icon: "Activity",
    },
    {
      name: "Orderflow",
      slug: "orderflow",
      description: "Spotting absorption/exhaustion at key levels",
      icon: "Waves",
    },
    {
      name: "Economic Events",
      slug: "economic-events",
      description: "Impact of economic releases and events",
      icon: "Calendar",
    },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }

  console.log("Seed data created successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
