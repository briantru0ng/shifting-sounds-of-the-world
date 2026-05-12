import type { GenreColors } from "../types";
import { HEATMAP_GENRES, OTHER_KEY } from "../constants";

interface Props {
  genreColors: GenreColors;
}

const DISPLAY_GENRES: readonly string[] = [...HEATMAP_GENRES, OTHER_KEY];

export default function Legend({ genreColors }: Props) {
  return (
    <div style={styles.container}>
      <div style={styles.title}>Genres</div>
      {DISPLAY_GENRES.map((genre) => (
        <div key={genre} style={styles.item}>
          <span style={{ ...styles.dot, background: genreColors[genre] || "#95A5A6" }} />
          <span style={styles.label}>{genre}</span>
        </div>
      ))}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: "absolute",
    top: 20,
    right: 20,
    background: "rgba(0, 0, 0, 0.75)",
    backdropFilter: "blur(10px)",
    padding: "14px 16px",
    borderRadius: 10,
    zIndex: 10,
    maxHeight: "70vh",
    overflowY: "auto",
  },
  title: {
    color: "#fff",
    fontFamily: "system-ui, sans-serif",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 8,
    opacity: 0.8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    flexShrink: 0,
  },
  label: {
    color: "#fff",
    fontFamily: "system-ui, sans-serif",
    fontSize: 12,
    opacity: 0.9,
  },
};
