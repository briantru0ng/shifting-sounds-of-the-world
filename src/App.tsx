import { useState, useEffect, useCallback, useRef } from "react";
import Globe from "./components/Globe";
import TimeSlider from "./components/TimeSlider";
import Legend from "./components/Legend";
import type { CitySnapshot, SnapshotIndex, GenreColors } from "./types";

const PRELOAD_AHEAD = 5;

export default function App() {
  const [dates, setDates] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [snapshot, setSnapshot] = useState<CitySnapshot[]>([]);
  const [genreColors, setGenreColors] = useState<GenreColors>({});
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const cache = useRef<Map<string, CitySnapshot[]>>(new Map());
  const playInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load index + genre colors on mount
  useEffect(() => {
    Promise.all([
      fetch("/snapshots/index.json").then((r) => r.json()) as Promise<SnapshotIndex>,
      fetch("/genre-colors.json").then((r) => r.json()) as Promise<GenreColors>,
    ]).then(([index, colors]) => {
      setDates(index.dates);
      setGenreColors(colors);
      setLoading(false);
    });
  }, []);

  // Fetch a snapshot (with cache)
  const fetchSnapshot = useCallback(
    async (date: string): Promise<CitySnapshot[]> => {
      if (cache.current.has(date)) {
        return cache.current.get(date)!;
      }
      const resp = await fetch(`/snapshots/${date}.json`);
      const data: CitySnapshot[] = await resp.json();
      cache.current.set(date, data);

      // Evict old cache entries if too large
      if (cache.current.size > 30) {
        const keys = Array.from(cache.current.keys());
        for (let i = 0; i < 10; i++) {
          cache.current.delete(keys[i]);
        }
      }

      return data;
    },
    []
  );

  // Load current snapshot + preload upcoming
  useEffect(() => {
    if (dates.length === 0) return;
    const date = dates[currentIndex];
    if (!date) return;

    fetchSnapshot(date).then(setSnapshot);

    // Preload next N
    for (let i = 1; i <= PRELOAD_AHEAD; i++) {
      const nextIdx = currentIndex + i;
      if (nextIdx < dates.length) {
        fetchSnapshot(dates[nextIdx]);
      }
    }
  }, [currentIndex, dates, fetchSnapshot]);

  // Play/pause
  useEffect(() => {
    if (playing) {
      playInterval.current = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev >= dates.length - 1) {
            setPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 400);
    } else if (playInterval.current) {
      clearInterval(playInterval.current);
      playInterval.current = null;
    }

    return () => {
      if (playInterval.current) clearInterval(playInterval.current);
    };
  }, [playing, dates.length]);

  if (loading) {
    return (
      <div style={styles.loading}>
        <p style={styles.loadingText}>Loading globe...</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <Globe data={snapshot} genreColors={genreColors} />
      <Legend genreColors={genreColors} />
      <TimeSlider
        dates={dates}
        currentIndex={currentIndex}
        playing={playing}
        onIndexChange={setCurrentIndex}
        onPlayToggle={() => setPlaying((p) => !p)}
      />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: "100%",
    height: "100%",
    position: "relative",
    background: "#000",
  },
  loading: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#000",
  },
  loadingText: {
    color: "#fff",
    fontFamily: "system-ui, sans-serif",
    fontSize: "1.2rem",
  },
};
