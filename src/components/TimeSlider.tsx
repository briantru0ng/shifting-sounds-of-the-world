interface Props {
  dates: string[];
  currentIndex: number;
  playing: boolean;
  onIndexChange: (index: number) => void;
  onPlayToggle: () => void;
}

export default function TimeSlider({
  dates,
  currentIndex,
  playing,
  onIndexChange,
  onPlayToggle,
}: Props) {
  const currentDate = dates[currentIndex] || "";

  return (
    <div style={styles.container}>
      <button onClick={onPlayToggle} style={styles.playBtn}>
        {playing ? "⏸" : "▶"}
      </button>
      <input
        type="range"
        min={0}
        max={dates.length - 1}
        value={currentIndex}
        onChange={(e) => onIndexChange(Number(e.target.value))}
        style={styles.slider}
      />
      <span style={styles.date}>{currentDate}</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: "absolute",
    bottom: 30,
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: 12,
    background: "rgba(0, 0, 0, 0.75)",
    backdropFilter: "blur(10px)",
    padding: "12px 24px",
    borderRadius: 12,
    zIndex: 10,
  },
  playBtn: {
    background: "none",
    border: "1px solid rgba(255,255,255,0.3)",
    color: "#fff",
    fontSize: 18,
    width: 36,
    height: 36,
    borderRadius: "50%",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  slider: {
    width: 300,
    cursor: "pointer",
    accentColor: "#4ECDC4",
  },
  date: {
    color: "#fff",
    fontFamily: "monospace",
    fontSize: 14,
    minWidth: 90,
  },
};
