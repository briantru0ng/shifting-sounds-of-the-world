export interface GenreSlice {
  genre: string;
  count: number;
  pct: number;
}

export interface CitySnapshot {
  city: string;
  lat: number;
  lng: number;
  genres: GenreSlice[];
}

export interface SnapshotIndex {
  dates: string[];
}

export type GenreColors = Record<string, string>;
