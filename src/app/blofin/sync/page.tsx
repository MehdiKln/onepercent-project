"use client";

import { useState, useEffect } from "react";
import { RefreshCw, Wallet, CheckCircle, AlertCircle, Loader2, ArrowRight, Trash2, Key, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface SyncStatus {
  totalTrades: number;
  lastSync: string | null;
}

interface SyncResult {
  success: boolean;
  message: string;
  imported: number;
  skipped: number;
  total: number;
  error?: string;
  details?: string;
}

export default function BlofinSyncPage() {
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);

  // Load saved credentials from localStorage
  useEffect(() => {
    const savedKey = localStorage.getItem("blofin-api-key");
    const savedSecret = localStorage.getItem("blofin-api-secret");
    const savedPassphrase = localStorage.getItem("blofin-passphrase");
    if (savedKey) setApiKey(savedKey);
    if (savedSecret) setApiSecret(savedSecret);
    if (savedPassphrase) setPassphrase(savedPassphrase);
    fetchSyncStatus();
  }, []);

  // Save credentials to localStorage when they change
  function saveCredentials() {
    localStorage.setItem("blofin-api-key", apiKey);
    localStorage.setItem("blofin-api-secret", apiSecret);
    localStorage.setItem("blofin-passphrase", passphrase);
    toast.success("Credentials saved locally");
  }

  function clearCredentials() {
    setApiKey("");
    setApiSecret("");
    setPassphrase("");
    localStorage.removeItem("blofin-api-key");
    localStorage.removeItem("blofin-api-secret");
    localStorage.removeItem("blofin-passphrase");
    toast.success("Credentials cleared");
  }

  async function fetchSyncStatus() {
    try {
      const response = await fetch("/api/blofin/sync");
      const data = await response.json();
      setSyncStatus(data);
    } catch (error) {
      console.error("Error fetching sync status:", error);
    }
  }

  async function handleSync() {
    if (!apiKey || !apiSecret || !passphrase) {
      toast.error("Please enter all API credentials");
      return;
    }

    setIsSyncing(true);
    setLastResult(null);

    // Save credentials on sync
    localStorage.setItem("blofin-api-key", apiKey);
    localStorage.setItem("blofin-api-secret", apiSecret);
    localStorage.setItem("blofin-passphrase", passphrase);

    try {
      const response = await fetch("/api/blofin/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, apiSecret, passphrase }),
      });

      const data = await response.json();

      if (response.ok) {
        setLastResult(data);
        toast.success(`Imported ${data.imported} trades`);
        fetchSyncStatus();
      } else {
        setLastResult({ ...data, success: false });
        toast.error(data.error || "Sync failed");
      }
    } catch (error) {
      console.error("Error syncing:", error);
      toast.error("Failed to sync trades");
      setLastResult({
        success: false,
        message: "Network error",
        imported: 0,
        skipped: 0,
        total: 0,
        error: String(error),
      });
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete all Blofin trades? This action cannot be undone.")) {
      return;
    }

    setIsDeleting(true);

    try {
      const response = await fetch("/api/blofin/sync", {
        method: "DELETE",
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(`Deleted ${data.deleted} trades`);
        setLastResult(null);
        fetchSyncStatus();
      } else {
        toast.error(data.error || "Delete failed");
      }
    } catch (error) {
      console.error("Error deleting:", error);
      toast.error("Failed to delete trades");
    } finally {
      setIsDeleting(false);
    }
  }

  const hasCredentials = apiKey && apiSecret && passphrase;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Sync Trades</h1>
        <p className="text-muted-foreground">
          Import your Blofin trades to your trading journal
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Credentials & Sync Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              API Credentials
            </CardTitle>
            <CardDescription>
              Enter your Blofin API credentials to sync trades
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter your API Key"
                className="font-mono text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiSecret">API Secret</Label>
              <div className="relative">
                <Input
                  id="apiSecret"
                  type={showSecret ? "text" : "password"}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Enter your API Secret"
                  className="font-mono text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="passphrase">Passphrase</Label>
              <div className="relative">
                <Input
                  id="passphrase"
                  type={showPassphrase ? "text" : "password"}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter your Passphrase"
                  className="font-mono text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase(!showPassphrase)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={saveCredentials}
                disabled={!hasCredentials}
                className="flex-1"
              >
                Save Locally
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearCredentials}
                className="flex-1"
              >
                Clear
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Credentials are saved in your browser&apos;s localStorage and sent server-side only during sync.
            </p>

            <div className="pt-2 border-t">
              <Button
                onClick={handleSync}
                disabled={isSyncing || !hasCredentials}
                className="w-full"
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Sync Now
                  </>
                )}
              </Button>
            </div>

            {/* Last Sync Result */}
            {lastResult && (
              <div
                className={`p-4 rounded-lg ${
                  lastResult.success ? "bg-profit/10" : "bg-loss/10"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {lastResult.success ? (
                    <CheckCircle className="h-5 w-5 text-profit" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-loss" />
                  )}
                  <span className="font-medium">
                    {lastResult.success ? "Sync Complete" : "Sync Failed"}
                  </span>
                </div>
                {lastResult.success ? (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div>
                        <p className="text-muted-foreground">Imported</p>
                        <p className="font-semibold text-profit">
                          {lastResult.imported}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Skipped</p>
                        <p className="font-semibold">{lastResult.skipped}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Total</p>
                        <p className="font-semibold">{lastResult.total}</p>
                      </div>
                    </div>
                    {lastResult.imported > 0 && (
                      <Link href="/journal" className="block mt-4">
                        <Button variant="outline" className="w-full">
                          View in Journal
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {lastResult.error || lastResult.message}
                    </p>
                    {lastResult.details && (
                      <p className="text-xs text-muted-foreground/70 mt-1 font-mono break-all">
                        {lastResult.details}
                      </p>
                    )}
                    {(lastResult as any).sample && (
                      <pre className="text-xs text-muted-foreground/70 mt-2 font-mono break-all whitespace-pre-wrap max-h-40 overflow-y-auto bg-muted/30 p-2 rounded">
                        {JSON.stringify((lastResult as any).sample, null, 2)}
                      </pre>
                    )}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Sync Status
            </CardTitle>
            <CardDescription>
              Current state of your Blofin imports
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground">
                  Imported Trades
                </p>
                <p className="text-2xl font-bold">
                  {syncStatus?.totalTrades || 0}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground">Last Sync</p>
                <p className="text-lg font-semibold">
                  {syncStatus?.lastSync
                    ? format(new Date(syncStatus.lastSync), "MMM d, HH:mm")
                    : "Never"}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-border">
              <h4 className="font-medium mb-2">How it works</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>1. Enter your Blofin API Key, Secret, and Passphrase</li>
                <li>2. Click Sync to fetch your trade history</li>
                <li>3. New trades are automatically imported to your journal</li>
                <li>4. Duplicate trades are skipped</li>
                <li>5. Add setup, emotions, and comments in the journal</li>
              </ul>
            </div>

            <div className="flex items-center gap-2">
              {hasCredentials ? (
                <Badge variant="outline" className="text-xs">
                  <span className="w-2 h-2 rounded-full bg-profit mr-1.5"></span>
                  Credentials Set
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs">
                  <span className="w-2 h-2 rounded-full bg-yellow-500 mr-1.5"></span>
                  No Credentials
                </Badge>
              )}
              <Badge variant="secondary">Server-side Auth</Badge>
            </div>

            {syncStatus && syncStatus.totalTrades > 0 && (
              <div className="pt-4 border-t">
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="w-full"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete All Blofin Trades ({syncStatus.totalTrades})
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  Delete all imported trades to re-sync with updated aggregation
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>About Trade Sync</CardTitle>
        </CardHeader>
        <CardContent className="prose prose-sm dark:prose-invert">
          <p className="text-muted-foreground">
            This feature syncs your closed trades from Blofin to your trading journal.
            The following data is automatically imported:
          </p>
          <div className="grid md:grid-cols-2 gap-4 mt-4">
            <div>
              <h4 className="font-medium text-foreground">Imported automatically:</h4>
              <ul className="text-muted-foreground mt-2 space-y-1">
                <li>Trade ticker (coin)</li>
                <li>Entry and exit prices (VWAP)</li>
                <li>Total position size</li>
                <li>P&L (realized)</li>
                <li>Trade direction (Long/Short)</li>
                <li>Timestamps</li>
                <li>Fees</li>
              </ul>
              <p className="text-xs text-muted-foreground mt-2 italic">
                Multiple fills are aggregated into a single trade with volume-weighted average prices
              </p>
            </div>
            <div>
              <h4 className="font-medium text-foreground">Add manually in journal:</h4>
              <ul className="text-muted-foreground mt-2 space-y-1">
                <li>Setup type</li>
                <li>Session</li>
                <li>Emotions</li>
                <li>Comments and notes</li>
                <li>Screenshots</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
