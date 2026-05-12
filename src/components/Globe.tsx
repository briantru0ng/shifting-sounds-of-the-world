import { useEffect, useRef } from "react";
import GlobeGL from "globe.gl";
import type { GlobeInstance } from "globe.gl";
import type { CitySnapshot, GenreColors } from "../types";

interface Props {
  data: CitySnapshot[];
  genreColors: GenreColors;
}

interface HeatPoint {
  lat: number;
  lng: number;
  altitude: number;
  radius: number;
  color: string;
  label: string;
}

const DEFAULT_COLOR = "#95A5A6";

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
}

function buildPoints(
  data: CitySnapshot[],
  genreColors: GenreColors
): HeatPoint[] {
  const points: HeatPoint[] = [];

  for (const city of data) {
    // Build tooltip for city center marker
    const lines = city.genres
      .map(
        (g) =>
          `<span style="color:${genreColors[g.genre] || DEFAULT_COLOR}">${g.genre}</span> ${Math.round(g.pct * 100)}%`
      )
      .join("<br/>");
    const tooltip = `<div style="text-align:center;font-family:system-ui;font-size:12px;color:#fff;background:rgba(0,0,0,0.85);padding:6px 10px;border-radius:6px;line-height:1.5;">
      <strong>${city.city}</strong><br/>${lines}
    </div>`;

    // Heatmap blobs: large, semi-transparent colored discs (thin cylinders)
    for (const slice of city.genres) {
      if (slice.pct < 0.02) continue;

      const color = genreColors[slice.genre] || DEFAULT_COLOR;
      const alpha = 0.25 + slice.pct * 0.4;
      const radius = 0.8 + slice.pct * 2.5;

      points.push({
        lat: city.lat,
        lng: city.lng,
        altitude: 0.002,
        radius,
        color: hexToRgba(color, alpha),
        label: "",
      });
    }

    // City center marker: small white dot with tooltip
    points.push({
      lat: city.lat,
      lng: city.lng,
      altitude: 0.008,
      radius: 0.15,
      color: "rgba(255,255,255,0.85)",
      label: tooltip,
    });
  }

  return points;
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
    globeRef.current.pointsData(buildPoints(data, genreColors));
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
