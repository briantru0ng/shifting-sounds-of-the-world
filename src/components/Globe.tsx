import { useEffect, useRef } from "react";
import GlobeGL from "globe.gl";
import type { GlobeInstance } from "globe.gl";
import type { CitySnapshot, GenreColors } from "../types";
import { HEATMAP_GENRES, OTHER_KEY } from "../constants";

interface Props {
  data: CitySnapshot[];
  genreColors: GenreColors;
}

interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

interface GenreHeatmap {
  genre: string;
  color: string;
  points: HeatmapPoint[];
}

interface CityMarker {
  lat: number;
  lng: number;
  altitude: number;
  radius: number;
  color: string;
  label: string;
}

const DEFAULT_COLOR = "#95A5A6";

function makeColorFn(hex: string): (t: number) => string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  return (t: number) => {
    const alpha = Math.min(t * 0.85, 0.75);
    return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
  };
}

function buildHeatmaps(
  data: CitySnapshot[],
  genreColors: GenreColors
): GenreHeatmap[] {
  const heatmapGenreSet = new Set<string>(HEATMAP_GENRES);
  const buckets = new Map<string, HeatmapPoint[]>();

  for (const genre of HEATMAP_GENRES) {
    buckets.set(genre, []);
  }
  buckets.set(OTHER_KEY, []);

  for (const city of data) {
    for (const slice of city.genres) {
      if (slice.pct < 0.02) continue;

      const bucket = heatmapGenreSet.has(slice.genre)
        ? slice.genre
        : OTHER_KEY;

      buckets.get(bucket)!.push({
        lat: city.lat,
        lng: city.lng,
        weight: slice.pct,
      });
    }
  }

  const heatmaps: GenreHeatmap[] = [];
  for (const [genre, points] of buckets) {
    if (points.length === 0) continue;
    heatmaps.push({
      genre,
      color: genreColors[genre] || DEFAULT_COLOR,
      points,
    });
  }

  return heatmaps;
}

function buildCityMarkers(
  data: CitySnapshot[],
  genreColors: GenreColors
): CityMarker[] {
  return data.map((city) => {
    const lines = city.genres
      .map(
        (g) =>
          `<span style="color:${genreColors[g.genre] || DEFAULT_COLOR}">${g.genre}</span> ${Math.round(g.pct * 100)}%`
      )
      .join("<br/>");
    const label = `<div style="text-align:center;font-family:system-ui;font-size:12px;color:#fff;background:rgba(0,0,0,0.85);padding:6px 10px;border-radius:6px;line-height:1.5;">
      <strong>${city.city}</strong><br/>${lines}
    </div>`;

    return {
      lat: city.lat,
      lng: city.lng,
      altitude: 0.012,
      radius: 0.15,
      color: "rgba(255,255,255,0.85)",
      label,
    };
  });
}

export default function Globe({ data, genreColors }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeInstance | null>(null);

  // Initialize globe once
  useEffect(() => {
    if (!containerRef.current) return;

    const globe = new GlobeGL(containerRef.current)
      .globeImageUrl("//unpkg.com/three-globe/example/img/earth-night.jpg")
      .backgroundImageUrl("//unpkg.com/three-globe/example/img/night-sky.png")
      .atmosphereColor("#4da6ff")
      .atmosphereAltitude(0.25)
      // Heatmap layer configuration
      .heatmapPoints("points")
      .heatmapPointLat("lat")
      .heatmapPointLng("lng")
      .heatmapPointWeight("weight")
      .heatmapBandwidth(4.0)
      .heatmapColorFn((d: object) => makeColorFn((d as GenreHeatmap).color))
      .heatmapColorSaturation(2.5)
      .heatmapBaseAltitude(0.005)
      .heatmapTopAltitude(0.08)
      .heatmapsTransitionDuration(0)
      // Points layer: small city center dots with hover tooltips
      .pointAltitude("altitude")
      .pointRadius("radius")
      .pointColor("color")
      .pointLabel("label")
      .pointsMerge(false);

    globe.pointOfView({ lat: 20, lng: 0, altitude: 2.5 });

    const handleResize = () => {
      if (containerRef.current) {
        globe.width(containerRef.current.clientWidth);
        globe.height(containerRef.current.clientHeight);
      }
    };
    window.addEventListener("resize", handleResize);
    handleResize();

    globeRef.current = globe;

    return () => {
      window.removeEventListener("resize", handleResize);
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
      globeRef.current = null;
    };
  }, []);

  // Update data when snapshot changes
  useEffect(() => {
    if (!globeRef.current) return;
    const heatmaps = buildHeatmaps(data, genreColors);
    const markers = buildCityMarkers(data, genreColors);
    globeRef.current.heatmapsData(heatmaps);
    globeRef.current.pointsData(markers);
  }, [data, genreColors]);

  return <div ref={containerRef} style={styles.globe} />;
}

const styles: Record<string, React.CSSProperties> = {
  globe: {
    width: "100%",
    height: "100%",
    position: "absolute",
    top: 0,
    left: 0,
  },
};
