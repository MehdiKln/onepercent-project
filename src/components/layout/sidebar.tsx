"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  BookOpen,
  Plus,
  BarChart3,
  Search,
  Settings,
  ChevronDown,
  TrendingUp,
  Calculator,
  ArrowUpDown,
  Layers,
  LayoutGrid,
  Activity,
  Waves,
  Calendar,
  RefreshCw,
  Wallet,
  LineChart,
  History,
  BookMarked,
  Globe,
  AlertTriangle,
  Compass,
  Library,
  BookText,
  Crosshair,
  Lightbulb,
  Target,
  CalendarClock,
  CalendarCheck,
  Newspaper,
} from "lucide-react";
import { useState } from "react";

const mainNavItems = [
  {
    title: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Playbook",
    href: "/journal",
    icon: BookOpen,
  },
  {
    title: "Add Trade",
    href: "/trades/new",
    icon: Plus,
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: BarChart3,
  },
  {
    title: "Statistics",
    href: "/statistics",
    icon: LineChart,
  },
  {
    title: "Edge Discovery",
    href: "/edge-discovery",
    icon: Compass,
  },
  {
    title: "Issue Tracker",
    href: "/issue-tracker",
    icon: AlertTriangle,
  },
];

const getMarketplansCategories = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return [
    { title: "Market Plans & Reviews", href: "/marketplans", icon: BookMarked },
    { title: "Current Month", href: `/marketplans?year=${year}&month=${month}`, icon: Calendar },
    { title: "Current Week", href: "/marketplans/current", icon: TrendingUp },
    { title: "Previous Week", href: "/marketplans/previous", icon: TrendingUp },
    { title: "Current Day", href: "/marketplans/current-day", icon: Calendar },
    { title: "Previous Day", href: "/marketplans/previous-day", icon: Calendar },
    { title: "New Week", href: "/marketplans/new", icon: Plus },
  ];
};

const dataCollectorCategories = [
  { title: "Market Flows", href: "/data-collector/market-flows", icon: Activity },
  { title: "Orderflow", href: "/data-collector/orderflow", icon: Waves },
  { title: "TPO", href: "/data-collector/tpo", icon: LayoutGrid },
  { title: "Divs CVD/RSI", href: "/data-collector/divs-cvd-rsi", icon: TrendingUp },
  { title: "Volume Profiles", href: "/data-collector/volume-profiles", icon: BarChart3 },
  { title: "Settlement & tValues", href: "/data-collector/settlement-tvalues", icon: Calculator },
  { title: "RTH Gap", href: "/data-collector/rth-gap", icon: ArrowUpDown },
];

const ressourcesCategories = [
  { title: "Playbook", href: "/ressources/playbook", icon: BookText },
  { title: "Setups", href: "/ressources/setups", icon: Crosshair },
  { title: "Execution Triggers", href: "/ressources/execution-triggers", icon: Target },
  { title: "Market Concepts", href: "/ressources/market-concepts", icon: Lightbulb },
  { title: "US Macro", href: "/ressources/us-macro", icon: Globe },
];

const hyperliquidCategories = [
  { title: "Portfolio", href: "/hyperliquid", icon: Wallet },
  { title: "Positions", href: "/hyperliquid/positions", icon: LineChart },
  { title: "Statistics", href: "/hyperliquid/statistics", icon: BarChart3 },
  { title: "Trade History", href: "/hyperliquid/history", icon: History },
  { title: "Sync Trades", href: "/hyperliquid/sync", icon: RefreshCw },
];

const blofinCategories = [
  { title: "Portfolio", href: "/blofin", icon: Wallet },
  { title: "Positions", href: "/blofin/positions", icon: LineChart },
  { title: "Statistics", href: "/blofin/statistics", icon: BarChart3 },
  { title: "Trade History", href: "/blofin/history", icon: History },
  { title: "Sync Trades", href: "/blofin/sync", icon: RefreshCw },
];

export function Sidebar() {
  const pathname = usePathname();
  const [marketplansOpen, setMarketplansOpen] = useState(
    pathname.startsWith("/marketplans")
  );
  const [dataCollectorOpen, setDataCollectorOpen] = useState(
    pathname.startsWith("/data-collector") && pathname !== "/data-collector/economic-events"
  );
  const [ressourcesOpen, setRessourcesOpen] = useState(
    pathname.startsWith("/ressources")
  );
  const [hyperliquidOpen, setHyperliquidOpen] = useState(
    pathname.startsWith("/hyperliquid")
  );
  const [blofinOpen, setBlofinOpen] = useState(
    pathname.startsWith("/blofin")
  );

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-border bg-sidebar">
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center border-b border-border px-6">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/logo.webp"
              alt="ONE%"
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="text-lg font-semibold tracking-tight">one<span className="text-primary">%</span></span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {mainNavItems.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.title}
                </Link>
              );
            })}
          </div>

          {/* Playbook Section */}
          <div className="mt-6">
            <button
              onClick={() => setMarketplansOpen(!marketplansOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/marketplans")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <BookMarked className="h-5 w-5" />
                Market Plans & Reviews
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  marketplansOpen && "rotate-180"
                )}
              />
            </button>

            {marketplansOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-3">
                {getMarketplansCategories().map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Events */}
          <div className="mt-2">
            <Link
              href="/events"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname === "/events"
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <CalendarClock className="h-5 w-5" />
              Events
            </Link>
          </div>

          {/* Events Stats */}
          <div className="mt-2">
            <Link
              href="/data-collector/economic-events"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname === "/data-collector/economic-events"
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <Calendar className="h-5 w-5" />
              Events Stats
            </Link>
          </div>

          {/* Daily Plan */}
          <div className="mt-2">
            <Link
              href="/marketplans/current-day"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname === "/marketplans/current-day"
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <CalendarCheck className="h-5 w-5" />
              Daily Plan
            </Link>
          </div>

          {/* Daily Brief */}
          <div className="mt-2">
            <Link
              href="/daily-brief"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/daily-brief")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <Newspaper className="h-5 w-5" />
              Daily Brief
            </Link>
          </div>

          {/* Data Collector Section */}
          <div className="mt-2">
            <button
              onClick={() => setDataCollectorOpen(!dataCollectorOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/data-collector") && pathname !== "/data-collector/economic-events"
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <Search className="h-5 w-5" />
                Data Collector
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  dataCollectorOpen && "rotate-180"
                )}
              />
            </button>

            {dataCollectorOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-3">
                {dataCollectorCategories.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ressources Section */}
          <div className="mt-2">
            <button
              onClick={() => setRessourcesOpen(!ressourcesOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/ressources")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <Library className="h-5 w-5" />
                Ressources
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  ressourcesOpen && "rotate-180"
                )}
              />
            </button>

            {ressourcesOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-3">
                {ressourcesCategories.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Global Portfolio */}
          <div className="mt-6">
            <Link
              href="/global"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/global")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <Globe className="h-5 w-5" />
              Global
            </Link>
          </div>

          {/* Hyperliquid Section */}
          <div className="mt-2">
            <button
              onClick={() => setHyperliquidOpen(!hyperliquidOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/hyperliquid")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <img
                  src="/hyperliquid.png"
                  alt="Hyperliquid"
                  className="h-5 w-5"
                />
                Hyperliquid
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  hyperliquidOpen && "rotate-180"
                )}
              />
            </button>

            {hyperliquidOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-3">
                {hyperliquidCategories.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Blofin Section */}
          <div className="mt-2">
            <button
              onClick={() => setBlofinOpen(!blofinOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/blofin")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <img
                  src="/blofin.png"
                  alt="Blofin"
                  className="h-5 w-5"
                />
                Blofin
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  blofinOpen && "rotate-180"
                )}
              />
            </button>

            {blofinOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-3">
                {blofinCategories.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Bottom section */}
        <div className="border-t border-border p-3">
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              pathname === "/settings"
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
            )}
          >
            <Settings className="h-5 w-5" />
            Settings
          </Link>
        </div>
      </div>
    </aside>
  );
}
