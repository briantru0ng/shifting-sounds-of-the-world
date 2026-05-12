/**
 * Generates static snapshot JSON files from the Turso database.
 * Each file represents one day's genre distribution across all cities.
 *
 * Usage: npx tsx scripts/generate-snapshots.ts
 */

import { config } from "dotenv";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

config();

const TURSO_DB_URL = process.env.TURSO_DB_URL || "";
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN || "";
const OUT_DIR = join(process.cwd(), "public", "snapshots");

interface City {
  city: string;
  slug: string;
  lat: number;
  lng: number;
}

interface TursoResponse {
  results: Array<{
    type: string;
    response?: {
      type: string;
      result?: {
        cols: Array<{ name: string }>;
        rows: Array<Array<{ type: string; value: string | null }>>;
      };
    };
    error?: { message: string };
  }>;
}

function tursoHttpUrl(): string {
  let url = TURSO_DB_URL;
  if (url.startsWith("libsql://")) {
    url = url.replace("libsql://", "https://");
  }
  return url.replace(/\/$/, "");
}

async function tursoQuery(sql: string): Promise<Record<string, string | null>[]> {
  const url = `${tursoHttpUrl()}/v2/pipeline`;
  const payload = {
    requests: [
      { type: "execute", stmt: { sql } },
      { type: "close" },
    ],
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TURSO_AUTH_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    throw new Error(`Turso HTTP ${resp.status}: ${await resp.text()}`);
  }

  const data: TursoResponse = await resp.json();
  const result = data.results[0];

  if (result.type === "error") {
    throw new Error(`Turso query error: ${result.error?.message}`);
  }

  const cols = result.response?.result?.cols?.map((c) => c.name) || [];
  const rows = result.response?.result?.rows || [];

  return rows.map((row) => {
    const obj: Record<string, string | null> = {};
    row.forEach((cell, i) => {
      obj[cols[i]] = cell.value;
    });
    return obj;
  });
}

async function main() {
  if (!TURSO_DB_URL || !TURSO_AUTH_TOKEN) {
    console.error("ERROR: TURSO_DB_URL and TURSO_AUTH_TOKEN must be set in .env");
    process.exit(1);
  }

  // Load cities with coordinates
  const cities: City[] = JSON.parse(
    readFileSync(join(process.cwd(), "cities.json"), "utf-8")
  );
  const cityCoords = new Map(cities.map((c) => [c.slug, { lat: c.lat, lng: c.lng, city: c.city }]));

  mkdirSync(OUT_DIR, { recursive: true });

  console.log("Fetching available dates from Turso...");
  const dates = await tursoQuery(
    "SELECT DISTINCT snapshot_date FROM chart_entries ORDER BY snapshot_date"
  );

  const dateList = dates.map((d) => d.snapshot_date!).filter(Boolean);
  console.log(`Found ${dateList.length} dates`);

  if (dateList.length === 0) {
    console.log("No data found. Writing empty index.");
    writeFileSync(join(OUT_DIR, "index.json"), JSON.stringify({ dates: [] }));
    return;
  }

  // For each date, get the dominant genre per city
  // We'll batch this into a single large query for efficiency
  console.log("Fetching genre data for all dates...");
  const allData = await tursoQuery(`
    SELECT
      ce.city,
      ce.snapshot_date,
      COALESCE(at.genre, 'Other') as genre,
      COUNT(*) as cnt
    FROM chart_entries ce
    LEFT JOIN apple_tags at ON ce.song_key = at.song_key
    GROUP BY ce.city, ce.snapshot_date, genre
    ORDER BY ce.snapshot_date, ce.city, cnt DESC
  `);

  // Organize: { date -> { city -> [{genre, count}] } }
  const byDateCity = new Map<string, Map<string, Array<{ genre: string; count: number }>>>();

  for (const row of allData) {
    const date = row.snapshot_date!;
    const city = row.city!;
    const genre = row.genre || "Other";
    const count = parseInt(row.cnt || "0", 10);

    if (!byDateCity.has(date)) {
      byDateCity.set(date, new Map());
    }
    const cityMap = byDateCity.get(date)!;
    if (!cityMap.has(city)) {
      cityMap.set(city, []);
    }
    cityMap.get(city)!.push({ genre, count });
  }

  // Generate snapshot files — each city gets its full genre breakdown
  let written = 0;
  for (const date of dateList) {
    const cityMap = byDateCity.get(date);
    if (!cityMap) continue;

    const snapshot: Array<{
      city: string;
      lat: number;
      lng: number;
      genres: Array<{ genre: string; count: number; pct: number }>;
    }> = [];

    for (const [citySlug, genres] of cityMap) {
      const coordsBySlug = cityCoords.get(citySlug);
      const coordsByName = cities.find(
        (c) => c.city.toLowerCase() === citySlug.toLowerCase()
      );
      const coords = coordsBySlug || (coordsByName ? { lat: coordsByName.lat, lng: coordsByName.lng, city: coordsByName.city } : null);

      if (!coords) continue;

      const totalSongs = genres.reduce((sum, g) => sum + g.count, 0);

      snapshot.push({
        city: coords.city,
        lat: coords.lat,
        lng: coords.lng,
        genres: genres.map((g) => ({
          genre: g.genre,
          count: g.count,
          pct: totalSongs > 0 ? Math.round((g.count / totalSongs) * 100) / 100 : 0,
        })),
      });
    }

    writeFileSync(join(OUT_DIR, `${date}.json`), JSON.stringify(snapshot));
    written++;

    if (written % 10 === 0) {
      console.log(`  Written ${written}/${dateList.length} snapshots...`);
    }
  }

  // Write index
  writeFileSync(
    join(OUT_DIR, "index.json"),
    JSON.stringify({ dates: dateList })
  );

  console.log(`\nDone! ${written} snapshot files written to ${OUT_DIR}`);
  console.log(`Index: ${dateList.length} dates (${dateList[0]} to ${dateList[dateList.length - 1]})`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
