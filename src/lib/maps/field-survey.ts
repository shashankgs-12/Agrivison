import { calculateHaversineDistance } from "@/lib/gis/geo-utils";
export type Point = [number, number];
export type Observation = {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
  altitude: number | null;
  speed: number | null;
};
export interface PositionSource {
  start(
    onPosition: (p: Observation) => void,
    onError: (message: string, fatal: boolean) => void,
  ): void;
  stop(): void;
}
export class BrowserPositionSource implements PositionSource {
  private watch: number | null = null;
  get active() {
    return this.watch !== null;
  }
  start(
    onPosition: (p: Observation) => void,
    onError: (message: string, fatal: boolean) => void,
  ) {
    this.stop();
    if (!navigator.geolocation) {
      onError("This browser does not support GPS.", true);
      return;
    }
    this.watch = navigator.geolocation.watchPosition(
      (p) =>
        onPosition({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
          altitude: p.coords.altitude,
          speed: p.coords.speed,
          timestamp: p.timestamp,
        }),
      (e) =>
        onError(
          e.code === 1
            ? "Location permission denied. Enable precise location in browser settings."
            : "GPS signal lost. Move outdoors and wait for a fresh fix.",
          e.code === 1,
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }
  stop() {
    if (this.watch !== null) {
      navigator.geolocation.clearWatch(this.watch);
      this.watch = null;
    }
  }
}
export function assessFix(
  p: Observation,
  last: Observation | null,
  maxAccuracyMeters = 25,
): "accept" | "poor" | "duplicate" | "jump" {
  if (
    !Number.isFinite(p.lat) ||
    !Number.isFinite(p.lng) ||
    Math.abs(p.lat) > 90 ||
    Math.abs(p.lng) > 180 ||
    !Number.isFinite(p.accuracy) ||
    p.accuracy <= 0 ||
    p.accuracy > maxAccuracyMeters ||
    !Number.isFinite(p.timestamp)
  )
    return "poor";
  if (!last) return "accept";
  const seconds = (p.timestamp - last.timestamp) / 1000;
  if (seconds <= 0) return "duplicate";
  const distance = calculateHaversineDistance(
    [last.lat, last.lng],
    [p.lat, p.lng],
  );
  if (distance > Math.max(30, Math.min(seconds, 15) * 8 + (p.accuracy + last.accuracy) * 0.5))
    return "jump";
  if (
    distance <
    Math.max(2, Math.min(6, Math.min(p.accuracy, last.accuracy) * 0.3))
  )
    return "duplicate";
  return "accept";
}
export function validateBoundary(input: Point[]): string | null {
  const pts =
    input.length > 1 &&
    input[0][0] === input.at(-1)![0] &&
    input[0][1] === input.at(-1)![1]
      ? input.slice(0, -1)
      : input;
  if (pts.length < 3) return "At least three distinct points are required.";
  if (
    pts.some(
      ([a, b]) =>
        !Number.isFinite(a) ||
        !Number.isFinite(b) ||
        Math.abs(a) > 90 ||
        Math.abs(b) > 180,
    )
  )
    return "Boundary contains invalid coordinates.";
  if (new Set(pts.map((p) => p.join(","))).size !== pts.length)
    return "Boundary contains duplicate points.";
  const cross = (a: Point, b: Point, c: Point) =>
    (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
  const on = (a: Point, b: Point, c: Point) =>
    c[0] >= Math.min(a[0], b[0]) &&
    c[0] <= Math.max(a[0], b[0]) &&
    c[1] >= Math.min(a[1], b[1]) &&
    c[1] <= Math.max(a[1], b[1]);
  // Compare only edges whose bounding boxes can intersect.
  const edges = pts.map((a, index) => {
    const b = pts[(index + 1) % pts.length];
    return {
      a, b, index,
      minLng: Math.min(a[1], b[1]), maxLng: Math.max(a[1], b[1]),
      minLat: Math.min(a[0], b[0]), maxLat: Math.max(a[0], b[0]),
    };
  }).sort((a, b) => a.minLng - b.minLng);
  for (let i = 0; i < edges.length; i++)
    for (let j = i + 1; j < edges.length; j++) {
      const first = edges[i], second = edges[j];
      if (second.minLng > first.maxLng) break;
      const gap = Math.abs(first.index - second.index);
      if (gap === 1 || gap === pts.length - 1 ||
        second.minLat > first.maxLat || second.maxLat < first.minLat) continue;
      const { a, b } = first;
      const { a: c, b: d } = second;
      const x = cross(a, b, c),
        y = cross(a, b, d),
        z = cross(c, d, a),
        w = cross(c, d, b);
      if (
        (x * y < 0 && z * w < 0) ||
        (x === 0 && on(a, b, c)) ||
        (y === 0 && on(a, b, d)) ||
        (z === 0 && on(c, d, a)) ||
        (w === 0 && on(c, d, b))
      )
        return "Boundary crosses or touches itself. Adjust the points.";
    }
  return null;
}
