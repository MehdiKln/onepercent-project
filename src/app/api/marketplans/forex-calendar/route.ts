import { NextRequest, NextResponse } from "next/server";

interface ForexEvent {
  title: string;
  country: string;
  date: string;
  time: string;
  impact: string;
  forecast: string;
  previous: string;
}

function parseXmlEvents(xml: string): ForexEvent[] {
  const events: ForexEvent[] = [];
  const eventRegex = /<event>([\s\S]*?)<\/event>/g;
  let match;

  while ((match = eventRegex.exec(xml)) !== null) {
    const block = match[1];
    const get = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?<\\/${tag}>`));
      return m ? m[1].trim() : "";
    };
    events.push({
      title: get("title"),
      country: get("country"),
      date: get("date"),
      time: get("time"),
      impact: get("impact"),
      forecast: get("forecast"),
      previous: get("previous"),
    });
  }

  return events;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const weekStart = searchParams.get("weekStart");

  try {
    const res = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.xml", {
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: "Failed to fetch calendar" }, { status: 502 });
    }

    const xml = await res.text();
    const allEvents = parseXmlEvents(xml);

    // Filter: USD only, High impact (Red Folder)
    let events = allEvents.filter(
      (e) => e.country === "USD" && e.impact === "High"
    );

    // If weekStart provided, filter by that week (Mon-Sun)
    if (weekStart) {
      const ws = new Date(weekStart);
      ws.setHours(0, 0, 0, 0);
      const we = new Date(ws);
      we.setDate(ws.getDate() + 6);
      we.setHours(23, 59, 59, 999);

      events = events.filter((e) => {
        const [month, day, year] = e.date.split("-").map(Number);
        const eventDate = new Date(year, month - 1, day);
        return eventDate >= ws && eventDate <= we;
      });
    }

    // Add day name and sort
    const enriched = events.map((e) => {
      const [m, d, y] = e.date.split("-").map(Number);
      const dateObj = new Date(y, m - 1, d);
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return {
        ...e,
        dayName: dayNames[dateObj.getDay()],
        monthDay: `${new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short" })} ${d}`,
      };
    });

    return NextResponse.json({ events: enriched });
  } catch (error) {
    console.error("Forex calendar fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch calendar" }, { status: 500 });
  }
}
