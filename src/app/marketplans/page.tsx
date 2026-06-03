import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { WeeklyOutlookList } from "@/components/marketplans/weekly-outlook-list";

interface Props {
  searchParams: Promise<{ year?: string; month?: string }>;
}

export default async function PlaybookPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Market Plans & Reviews</h1>
          <p className="text-muted-foreground">
            Weekly outlooks and daily trading plans
          </p>
        </div>
        <Link href="/marketplans/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Week
          </Button>
        </Link>
      </div>
      <WeeklyOutlookList
        initialYear={params.year}
        initialMonth={params.month}
      />
    </div>
  );
}
