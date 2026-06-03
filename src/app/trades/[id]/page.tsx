import { notFound } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import Image from "next/image";
import {
  TrendingUp,
  TrendingDown,
  ArrowLeft,
  Edit,
  Clock,
  ImageIcon,
} from "lucide-react";
import prisma from "@/lib/prisma";
import { formatCurrency, formatPercent, formatDuration } from "@/lib/calculations";
import { ALL_ISSUES } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { DeleteTradeButton } from "@/components/trades/delete-trade-button";
import { ImageLightbox } from "@/components/trades/image-lightbox";

async function getTrade(id: string) {
  const trade = await prisma.trade.findUnique({
    where: { id },
    include: { setup: true, images: true },
  });

  if (!trade) return null;

  return {
    ...trade,
    emotions: JSON.parse(trade.emotions) as string[],
    issues: (() => { try { return JSON.parse(trade.issues); } catch { return []; } })() as string[],
    issueEmotions: (() => { try { return JSON.parse(trade.issueEmotions); } catch { return []; } })() as string[],
  };
}

export default async function TradeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const trade = await getTrade(id);

  if (!trade) {
    notFound();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/journal">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <CryptoIcon symbol={trade.ticker} size="lg" className="h-10 w-10" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold">{trade.ticker}</h1>
                  {trade.direction === "Long" ? (
                    <TrendingUp className="h-5 w-5 text-profit" />
                  ) : (
                    <TrendingDown className="h-5 w-5 text-loss" />
                  )}
                </div>
                <p className="text-muted-foreground">
                  {format(new Date(trade.date), "EEEE, MMMM d, yyyy")}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/trades/${trade.id}/edit`}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <DeleteTradeButton tradeId={trade.id} />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Main Info */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Trade Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Result Banner */}
            {trade.result && (
              <div
                className={`p-4 rounded-lg ${
                  trade.result === "Win"
                    ? "bg-profit/10"
                    : trade.result === "Loss"
                    ? "bg-loss/10"
                    : trade.result === "Ongoing"
                    ? "bg-blue-500/10"
                    : "bg-muted"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Result</p>
                    <p
                      className={`text-2xl font-bold ${
                        trade.result === "Win"
                          ? "text-profit"
                          : trade.result === "Loss"
                          ? "text-loss"
                          : trade.result === "Ongoing"
                          ? "text-blue-500"
                          : ""
                      }`}
                    >
                      {trade.result}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">R:R</p>
                    <p
                      className={`text-2xl font-bold ${
                        (trade.realizedRR || 0) >= 0 ? "text-profit" : "text-loss"
                      }`}
                    >
                      {trade.realizedRR !== null
                        ? `${trade.realizedRR >= 0 ? "+" : ""}${trade.realizedRR.toFixed(2)}R`
                        : "-"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">P&L %</p>
                    <p
                      className={`text-2xl font-bold ${
                        (trade.pnlPercent || 0) >= 0 ? "text-profit" : "text-loss"
                      }`}
                    >
                      {trade.pnlPercent !== null
                        ? formatPercent(trade.pnlPercent)
                        : "-"}
                    </p>
                  </div>
                  {trade.pnlDollar !== null && (
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">P&L $</p>
                      <p
                        className={`text-2xl font-bold ${
                          (trade.pnlDollar || 0) >= 0 ? "text-profit" : "text-loss"
                        }`}
                      >
                        {trade.pnlDollar >= 0 ? "+" : "-"}${Math.abs(trade.pnlDollar).toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Price Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Entry Price</p>
                <p className="text-lg font-semibold">
                  ${trade.entryPrice.toFixed(2)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Exit Price</p>
                <p className="text-lg font-semibold">
                  {trade.exitPrice ? `$${trade.exitPrice.toFixed(2)}` : "-"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Stop Loss</p>
                <p className="text-lg font-semibold">
                  {trade.stopLoss ? `$${trade.stopLoss.toFixed(2)}` : "-"}
                </p>
              </div>
              {(trade.takeProfit || trade.takeProfit2 || trade.takeProfit3) && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Take Profit</p>
                  <div className="space-y-0.5">
                    {trade.takeProfit && (
                      <p className="text-lg font-semibold">
                        <span className="text-xs text-muted-foreground mr-1">TP1</span>
                        ${trade.takeProfit.toFixed(2)}
                      </p>
                    )}
                    {trade.takeProfit2 && (
                      <p className="text-base font-semibold">
                        <span className="text-xs text-muted-foreground mr-1">TP2</span>
                        ${trade.takeProfit2.toFixed(2)}
                      </p>
                    )}
                    {trade.takeProfit3 && (
                      <p className="text-base font-semibold">
                        <span className="text-xs text-muted-foreground mr-1">TP3</span>
                        ${trade.takeProfit3.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* More Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Position Size</p>
                <p className="font-medium">{trade.positionSize}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">P&L %</p>
                <p
                  className={`font-medium ${
                    (trade.pnlPercent || 0) >= 0 ? "text-profit" : "text-loss"
                  }`}
                >
                  {trade.pnlPercent !== null
                    ? formatPercent(trade.pnlPercent)
                    : "-"}
                </p>
              </div>
              {trade.pnlDollar !== null && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">P&L $</p>
                  <p
                    className={`font-medium ${
                      (trade.pnlDollar || 0) >= 0 ? "text-profit" : "text-loss"
                    }`}
                  >
                    {trade.pnlDollar >= 0 ? "+" : "-"}${Math.abs(trade.pnlDollar).toFixed(2)}
                  </p>
                </div>
              )}
              {trade.plannedRR && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Planned R:R</p>
                  <p className="font-medium">{trade.plannedRR.toFixed(2)}</p>
                </div>
              )}
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Realized R:R</p>
                <p className="font-medium">
                  {trade.realizedRR
                    ? `${trade.realizedRR > 0 ? "+" : ""}${trade.realizedRR.toFixed(
                        2
                      )}R`
                    : "-"}
                </p>
              </div>
            </div>

            {/* MAE / MFE */}
            {(trade.maePrice || trade.mfePrice) && (
              <>
                <Separator />
                {/* Row 1: Price levels + R multiples */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">MAE Price</p>
                    <p className="font-medium text-loss">
                      {trade.maePrice ? `$${trade.maePrice.toFixed(2)}` : "-"}
                    </p>
                    {trade.maePrice && (
                      <p className="text-xs text-loss/70">
                        {(() => {
                          const pts = trade.direction === "Long"
                            ? trade.entryPrice - trade.maePrice
                            : trade.maePrice - trade.entryPrice;
                          return `-${Math.abs(pts).toFixed(2)} pts`;
                        })()}
                      </p>
                    )}
                    {trade.maePrice && trade.positionSize && (
                      <p className="text-xs text-loss/60">
                        {(() => {
                          const delta = trade.direction === "Long"
                            ? trade.entryPrice - trade.maePrice
                            : trade.maePrice - trade.entryPrice;
                          return `-$${Math.abs(delta * trade.positionSize).toFixed(2)}`;
                        })()}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">MFE Price</p>
                    <p className="font-medium text-profit">
                      {trade.mfePrice ? `$${trade.mfePrice.toFixed(2)}` : "-"}
                    </p>
                    {trade.mfePrice && (
                      <p className="text-xs text-profit/70">
                        {(() => {
                          const pts = trade.direction === "Long"
                            ? trade.mfePrice - trade.entryPrice
                            : trade.entryPrice - trade.mfePrice;
                          return `+${Math.abs(pts).toFixed(2)} pts`;
                        })()}
                      </p>
                    )}
                    {trade.mfePrice && trade.positionSize && (
                      <p className="text-xs text-profit/60">
                        {(() => {
                          const delta = trade.direction === "Long"
                            ? trade.mfePrice - trade.entryPrice
                            : trade.entryPrice - trade.mfePrice;
                          return `+$${Math.abs(delta * trade.positionSize).toFixed(2)}`;
                        })()}
                      </p>
                    )}
                  </div>
                  {trade.stopLoss && trade.maePrice && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">MAE in R</p>
                      <p className="font-medium text-loss">
                        {(() => {
                          const risk = Math.abs(trade.entryPrice - trade.stopLoss);
                          if (risk === 0) return "-";
                          const maeR = trade.direction === "Long"
                            ? (trade.entryPrice - trade.maePrice) / risk
                            : (trade.maePrice - trade.entryPrice) / risk;
                          return `-${Math.abs(maeR).toFixed(2)}R`;
                        })()}
                      </p>
                      {trade.maePrice && trade.stopLoss && (
                        <p className="text-xs text-muted-foreground">
                          {(() => {
                            const stopDist = trade.direction === "Long"
                              ? trade.entryPrice - trade.stopLoss
                              : trade.stopLoss - trade.entryPrice;
                            const maePts = trade.direction === "Long"
                              ? trade.entryPrice - trade.maePrice
                              : trade.maePrice - trade.entryPrice;
                            if (stopDist <= 0) return null;
                            const pct = (maePts / stopDist) * 100;
                            return `${Math.min(100, Math.max(0, pct)).toFixed(1)}% of stop`;
                          })()}
                        </p>
                      )}
                    </div>
                  )}
                  {trade.stopLoss && trade.mfePrice && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">MFE in R</p>
                      <p className="font-medium text-profit">
                        {(() => {
                          const risk = Math.abs(trade.entryPrice - trade.stopLoss);
                          if (risk === 0) return "-";
                          const mfeR = trade.direction === "Long"
                            ? (trade.mfePrice - trade.entryPrice) / risk
                            : (trade.entryPrice - trade.mfePrice) / risk;
                          return `+${Math.abs(mfeR).toFixed(2)}R`;
                        })()}
                      </p>
                    </div>
                  )}
                </div>

                {/* Row 2: Exit efficiency */}
                {(trade.mfePrice || trade.maePrice) && trade.exitPrice && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-1">
                    {/* Points Taken */}
                    {trade.exitPrice && (
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">Points Taken</p>
                        <p className={`font-medium ${(trade.direction === "Long" ? trade.exitPrice - trade.entryPrice : trade.entryPrice - trade.exitPrice) >= 0 ? "text-profit" : "text-loss"}`}>
                          {(() => {
                            const taken = trade.direction === "Long"
                              ? trade.exitPrice - trade.entryPrice
                              : trade.entryPrice - trade.exitPrice;
                            const mfePts = trade.mfePrice
                              ? (trade.direction === "Long"
                                ? trade.mfePrice - trade.entryPrice
                                : trade.entryPrice - trade.mfePrice)
                              : null;
                            const takenStr = `${taken >= 0 ? "+" : ""}${taken.toFixed(2)}`;
                            return mfePts !== null
                              ? `${takenStr} / ${mfePts.toFixed(2)} pts`
                              : `${takenStr} pts`;
                          })()}
                        </p>
                        <p className="text-xs text-muted-foreground">At exit / MFE from entry</p>
                      </div>
                    )}

                    {/* MFE Captured % — wins */}
                    {trade.mfePrice && trade.exitPrice && trade.result !== "Loss" && (
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">MFE Captured</p>
                        <p className="font-medium text-profit">
                          {(() => {
                            const totalMove = trade.direction === "Long"
                              ? trade.mfePrice - trade.entryPrice
                              : trade.entryPrice - trade.mfePrice;
                            const captured = trade.direction === "Long"
                              ? trade.exitPrice - trade.entryPrice
                              : trade.entryPrice - trade.exitPrice;
                            if (totalMove <= 0) return "-";
                            const pct = (captured / totalMove) * 100;
                            return `${Math.max(0, pct).toFixed(1)}%`;
                          })()}
                        </p>
                        <p className="text-xs text-muted-foreground">Of max favorable move</p>
                      </div>
                    )}

                    {/* TP Slack — wins */}
                    {trade.mfePrice && trade.exitPrice && trade.result !== "Loss" && (
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">TP Slack</p>
                        <p className="font-medium text-blue-400">
                          {(() => {
                            const mfePts = trade.direction === "Long"
                              ? trade.mfePrice - trade.entryPrice
                              : trade.entryPrice - trade.mfePrice;
                            const taken = trade.direction === "Long"
                              ? trade.exitPrice - trade.entryPrice
                              : trade.entryPrice - trade.exitPrice;
                            const left = mfePts - Math.max(0, taken);
                            return left > 0 ? `${left.toFixed(2)} pts` : "0 pts";
                          })()}
                        </p>
                        <p className="text-xs text-muted-foreground">MFE pts not captured</p>
                      </div>
                    )}

                    {/* MAE Reached % — losses */}
                    {trade.maePrice && trade.exitPrice && trade.result === "Loss" && (
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">MAE Reached</p>
                        <p className="font-medium text-loss">
                          {(() => {
                            const totalAdverse = trade.direction === "Long"
                              ? trade.entryPrice - trade.maePrice
                              : trade.maePrice - trade.entryPrice;
                            const exitAdverse = trade.direction === "Long"
                              ? trade.entryPrice - trade.exitPrice
                              : trade.exitPrice - trade.entryPrice;
                            if (totalAdverse <= 0) return "-";
                            const pct = (exitAdverse / totalAdverse) * 100;
                            return `${Math.min(100, Math.max(0, pct)).toFixed(1)}%`;
                          })()}
                        </p>
                        <p className="text-xs text-muted-foreground">Exited at X% of adverse move</p>
                      </div>
                    )}

                    {/* Stop Slack */}
                    {trade.maePrice && trade.stopLoss && (
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">Stop Slack</p>
                        <p className="font-medium text-yellow-400">
                          {(() => {
                            const stopDist = trade.direction === "Long"
                              ? trade.entryPrice - trade.stopLoss
                              : trade.stopLoss - trade.entryPrice;
                            const maePts = trade.direction === "Long"
                              ? trade.entryPrice - trade.maePrice
                              : trade.maePrice - trade.entryPrice;
                            const slack = stopDist - maePts;
                            return slack > 0 ? `${slack.toFixed(2)} pts unused` : "Stop was tight";
                          })()}
                        </p>
                        <p className="text-xs text-muted-foreground">Could tighten stop by</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Entry / Exit Time & Duration */}
            {(trade.entryTime || trade.exitTime || trade.duration) && (
              <>
                <Separator />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {trade.entryTime && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Entry Time</p>
                      <p className="font-medium">
                        {new Date(trade.entryTime).toLocaleString("fr-FR", {
                          day: "2-digit", month: "2-digit", year: "numeric",
                          hour: "2-digit", minute: "2-digit",
                          timeZone: "Europe/Paris",
                        })}
                      </p>
                    </div>
                  )}
                  {trade.exitTime && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Exit Time</p>
                      <p className="font-medium">
                        {new Date(trade.exitTime).toLocaleString("fr-FR", {
                          day: "2-digit", month: "2-digit", year: "numeric",
                          hour: "2-digit", minute: "2-digit",
                          timeZone: "Europe/Paris",
                        })}
                      </p>
                    </div>
                  )}
                  {trade.duration && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Duration</p>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <p className="font-medium">{formatDuration(trade.duration)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Comments & Screenshots by Phase */}
            {(trade.commentsBefore || trade.commentsDuring || trade.commentsAfter ||
              (trade.images && trade.images.length > 0) || trade.comments) && (
              <>
                <Separator />

                {/* Legacy comments (for old trades) */}
                {trade.comments && !trade.commentsBefore && !trade.commentsDuring && !trade.commentsAfter ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium">Comments</p>
                    <p className="text-muted-foreground whitespace-pre-wrap text-sm">
                      {trade.comments}
                    </p>
                  </div>
                ) : (
                  <Tabs defaultValue="before">
                    <TabsList className="bg-muted/50">
                      <TabsTrigger
                        value="before"
                        className="data-[state=active]:!bg-blue-500 data-[state=active]:!text-white hover:text-blue-400"
                      >
                        Before
                      </TabsTrigger>
                      <TabsTrigger
                        value="during"
                        className="data-[state=active]:!bg-yellow-500 data-[state=active]:!text-white hover:text-yellow-400"
                      >
                        During
                      </TabsTrigger>
                      <TabsTrigger
                        value="after"
                        className="data-[state=active]:!bg-profit data-[state=active]:!text-white hover:text-profit"
                      >
                        After
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="before" className="mt-3 space-y-3">
                      {trade.commentsBefore ? (
                        <div className="rich-editor-content pl-4 border-l-2 border-blue-500/30"
                          dangerouslySetInnerHTML={{ __html: trade.commentsBefore }}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground/50 italic">No notes before the trade.</p>
                      )}
                      {trade.images?.filter(img => img.type === "before").length > 0 && (
                        <ImageLightbox images={trade.images.filter(img => img.type === "before")} />
                      )}
                    </TabsContent>

                    <TabsContent value="during" className="mt-3 space-y-3">
                      {trade.commentsDuring ? (
                        <div className="rich-editor-content pl-4 border-l-2 border-yellow-500/30"
                          dangerouslySetInnerHTML={{ __html: trade.commentsDuring }}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground/50 italic">No notes during the trade.</p>
                      )}
                      {trade.images?.filter(img => img.type === "during").length > 0 && (
                        <ImageLightbox images={trade.images.filter(img => img.type === "during")} />
                      )}
                    </TabsContent>

                    <TabsContent value="after" className="mt-3 space-y-3">
                      {trade.commentsAfter ? (
                        <div className="rich-editor-content pl-4 border-l-2 border-profit/30"
                          dangerouslySetInnerHTML={{ __html: trade.commentsAfter }}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground/50 italic">No notes after the trade.</p>
                      )}
                      {trade.images?.filter(img => img.type === "after").length > 0 && (
                        <ImageLightbox images={trade.images.filter(img => img.type === "after")} />
                      )}
                    </TabsContent>
                  </Tabs>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Meta Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Portfolio</span>
                <Badge variant="outline">
                  {trade.portfolio === "manual" ? "Manual" : "Hyperliquid"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Direction</span>
                <Badge
                  variant="outline"
                  className={
                    trade.direction === "Long"
                      ? "border-profit/50 text-profit"
                      : "border-loss/50 text-loss"
                  }
                >
                  {trade.direction}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Session</span>
                <span className="font-medium">{trade.session}</span>
              </div>
              {trade.setup && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Setup</span>
                  <span className="font-medium text-right max-w-[150px] truncate">
                    {trade.setup.name}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pros / Cons */}
          {(trade.pros || trade.cons) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pros / Cons</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {trade.pros && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-profit">Pros</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap pl-4 border-l-2 border-profit/30">
                      {trade.pros}
                    </p>
                  </div>
                )}
                {trade.cons && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-loss">Cons</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap pl-4 border-l-2 border-loss/30">
                      {trade.cons}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Emotions */}
          {trade.emotions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Emotions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {trade.emotions.map((emotion) => (
                    <Badge key={emotion} variant="secondary">
                      {emotion}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Issues */}
          {trade.issues.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange-500" />
                  Issues
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {trade.issues.map((issueKey) => {
                    const def = ALL_ISSUES.find((i) => i.key === issueKey);
                    const color =
                      def?.category === "execution" ? "bg-orange-500/10 text-orange-400 border-orange-500/30" :
                      def?.category === "risk" ? "bg-red-500/10 text-red-400 border-red-500/30" :
                      "bg-yellow-500/10 text-yellow-400 border-yellow-500/30";
                    return (
                      <Badge key={issueKey} variant="outline" className={color}>
                        {def?.label ?? issueKey}
                      </Badge>
                    );
                  })}
                </div>
                {trade.issueEmotions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-border">
                    {trade.issueEmotions.map((e) => (
                      <Badge key={e} variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30 text-xs">
                        {e}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Hyperliquid Specific */}
          {trade.portfolio === "hyperliquid" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Hyperliquid Data</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {trade.liquidationPrice && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Liquidation</span>
                    <span className="font-medium">
                      ${trade.liquidationPrice.toFixed(2)}
                    </span>
                  </div>
                )}
                {trade.marginUsed && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Margin Used</span>
                    <span className="font-medium">
                      ${trade.marginUsed.toFixed(2)}
                    </span>
                  </div>
                )}
                {trade.funding && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Funding</span>
                    <span
                      className={`font-medium ${
                        trade.funding >= 0 ? "text-profit" : "text-loss"
                      }`}
                    >
                      {formatCurrency(trade.funding)}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
