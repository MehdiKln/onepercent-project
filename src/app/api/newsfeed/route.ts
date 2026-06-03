import { NextResponse } from "next/server";

const NITTER_INSTANCES = [
  "https://nitter.privacydev.net",
  "https://nitter.poast.org",
  "https://nitter.cz",
  "https://nitter.it",
  "https://nitter.nl",
  "https://nitter.net",
  "https://nitter.1d4.us",
  "https://nitter.woodland.cafe",
  "https://nitter.sethforprivacy.com",
  "https://bird.trom.tf",
  "https://nitter.privacy.com.de",
  "https://nitter.rawbit.ninja",
  "https://nitter.mint.lgbt",
  "https://nitter.fdn.fr",
  "https://notabird.site",
  "https://nitter.eu",
];

const ACCOUNTS = [
  { handle: "zerohedge", name: "ZeroHedge" },
  { handle: "solidintel_x", name: "Solid Intel" },
  { handle: "WatcherGuru", name: "Watcher.Guru" },
  { handle: "KobeissLetter", name: "Kobeiss Letter" },
  { handle: "DeItaone", name: "Walter Bloomberg" },
];

interface Tweet {
  id: string;
  handle: string;
  name: string;
  text: string;
  date: string;
  url: string;
}

interface FeedResult {
  handle: string;
  count: number;
  source: string | null;
  error: string | null;
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(s: string) {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

// ─── Nitter HTML parser (real-time, no RSS cache delay) ──────────────────────

function parseNitterDate(title: string): string {
  if (!title) return new Date().toISOString();
  // "2026-05-08 14:25:50 UTC"
  const iso = Date.parse(title.replace(" UTC", "Z").replace(" ", "T"));
  if (!isNaN(iso)) return new Date(iso).toISOString();
  // "May 8, 2026 · 2:30 PM UTC"
  const m = title.match(/^([A-Za-z]+ \d+, \d{4}) · (\d+:\d+ [AP]M) UTC$/);
  if (m) {
    const ts = Date.parse(`${m[1]} ${m[2]} UTC`);
    if (!isNaN(ts)) return new Date(ts).toISOString();
  }
  return new Date().toISOString();
}

function extractNitterAvatar(html: string): string | null {
  // Profile card avatar: src="/pic/pbs.twimg.com%2Fprofile_images%2F..."
  const m = html.match(/class="[^"]*profile-card-avatar[^"]*"[\s\S]{0,200}?src="([^"]+)"/);
  if (!m) return null;
  const picM = m[1].match(/\/pic\/(.+)/);
  if (picM) {
    const decoded = decodeURIComponent(picM[1]);
    if (decoded.startsWith("pbs.twimg.com")) return `https://${decoded}`;
  }
  return null;
}

function parseNitterPage(html: string, handle: string, name: string): { tweets: Tweet[]; avatar: string | null } {
  const avatar = extractNitterAvatar(html);
  const tweets: Tweet[] = [];

  // Split into per-tweet blocks on timeline-item boundaries
  const blocks = html.split(/class="timeline-item/);

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];

    // Skip pinned / retweet tombstones (no tweet-text)
    if (!block.includes("tweet-text")) continue;

    // Tweet ID from /handle/status/ID href
    const idM = block.match(/href="\/[^/]+\/status\/(\d+)"/);
    if (!idM) continue;
    const id = idM[1];

    // Date from title attribute of the date anchor
    const dateM = block.match(/class="tweet-date[^"]*"[\s\S]{0,200}?title="([^"]+)"/);
    const date = parseNitterDate(dateM?.[1] ?? "");

    // Tweet text — take first tweet-text div (not quoted tweet)
    const textM = block.match(/class="tweet-text[^"]*"[^>]*dir="[^"]*">([\s\S]*?)<\/div>/);
    if (!textM) continue;
    const text = decodeEntities(stripTags(textM[1]));
    if (!text) continue;

    tweets.push({ id, handle, name, text, date, url: `https://x.com/${handle}/status/${id}` });
  }

  return { tweets, avatar };
}

// ─── Nitter RSS parser (fallback, ~15 min cache on Nitter side) ──────────────

function parseChannelAvatar(xml: string): string | null {
  const channelPart = xml.split("<item>")[0];
  const m = channelPart.match(/<image>[\s\S]*?<url>([^<]+)<\/url>/);
  if (!m) return null;
  const raw = m[1].trim();
  const picM = raw.match(/\/pic\/(.+)$/);
  if (picM) {
    const decoded = decodeURIComponent(picM[1]);
    if (decoded.startsWith("pbs.twimg.com")) return `https://${decoded}`;
  }
  return raw.includes("pbs.twimg.com") ? raw : null;
}

function parseRSS(xml: string, handle: string, name: string): Tweet[] {
  const tweets: Tweet[] = [];
  const itemRx = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRx.exec(xml)) !== null) {
    const item = m[1];
    const titleRaw =
      item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ??
      item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const text = decodeEntities(stripTags(titleRaw));
    if (!text) continue;
    const dateStr = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim() ?? "";
    const date = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString();
    const nitterUrl = item.match(/<link>(https?:\/\/[^\s<]+)<\/link>/)?.[1]?.trim() ?? "";
    const url = nitterUrl.replace(/^https?:\/\/[^/]+\//, "https://x.com/");
    tweets.push({ id: nitterUrl || `${handle}-${date}`, handle, name, text, date, url });
  }
  return tweets;
}

// ─── Fetchers ────────────────────────────────────────────────────────────────

const FETCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

async function tryNitterHtml(
  handle: string,
  name: string
): Promise<{ tweets: Tweet[]; avatar: string | null; source: string } | null> {
  for (const instance of NITTER_INSTANCES) {
    try {
      const res = await fetch(`${instance}/${handle}`, {
        signal: AbortSignal.timeout(6000),
        headers: { ...FETCH_HEADERS, Accept: "text/html" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const html = await res.text();
      if (!html.includes("tweet-text")) continue;
      const { tweets, avatar } = parseNitterPage(html, handle, name);
      if (tweets.length > 0) return { tweets, avatar, source: `${instance}/html` };
    } catch { /* next */ }
  }
  return null;
}

async function tryNitterRss(
  handle: string,
  name: string
): Promise<{ tweets: Tweet[]; avatar: string | null; source: string } | null> {
  for (const instance of NITTER_INSTANCES) {
    try {
      const res = await fetch(`${instance}/${handle}/rss`, {
        signal: AbortSignal.timeout(5000),
        headers: { ...FETCH_HEADERS, Accept: "text/xml, application/rss+xml, application/xml, */*" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const xml = await res.text();
      if (!xml.includes("<item>")) continue;
      const tweets = parseRSS(xml, handle, name);
      if (tweets.length === 0) continue;
      const avatar = parseChannelAvatar(xml);
      return { tweets, avatar, source: `${instance}/rss` };
    } catch { /* next */ }
  }
  return null;
}

async function fetchAccount(
  handle: string,
  name: string
): Promise<{ tweets: Tweet[]; avatar: string | null; debug: FeedResult }> {
  // HTML first (real-time), RSS as fallback (cached but more compatible)
  const html = await tryNitterHtml(handle, name);
  if (html) {
    return { tweets: html.tweets, avatar: html.avatar, debug: { handle, count: html.tweets.length, source: html.source, error: null } };
  }

  const rss = await tryNitterRss(handle, name);
  if (rss) {
    return { tweets: rss.tweets, avatar: rss.avatar, debug: { handle, count: rss.tweets.length, source: rss.source, error: null } };
  }

  return { tweets: [], avatar: null, debug: { handle, count: 0, source: null, error: "All sources failed" } };
}

export async function GET() {
  const results = await Promise.all(ACCOUNTS.map(({ handle, name }) => fetchAccount(handle, name)));

  const allTweets: Tweet[] = results.flatMap((r) => r.tweets);
  allTweets.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const avatars: Record<string, string> = {};
  results.forEach((r) => { if (r.avatar) avatars[r.debug.handle] = r.avatar; });

  return NextResponse.json({
    tweets: allTweets.slice(0, 150),
    avatars,
    debug: results.map((r) => r.debug),
  });
}
