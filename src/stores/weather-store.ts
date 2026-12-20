import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DetailedWeatherData } from "@/lib/weather/api";
import { reverseGeocodeAddress } from "@/lib/gis/geo-utils";
import { useAuthStore } from "@/stores/auth-store";

interface WeatherState {
  weather: DetailedWeatherData | null;
  loading: boolean;
  error: string | null;
  userCoords: { lat: number; lng: number } | null;
  cachedAt: number | null;
  offlineMode: boolean;
  ownerId: string | null;
  locationNotice: string | null;
  synchronizeOwner: () => void;
  fetchWeather: (lat?: number, lng?: number, locationNameOverride?: string) => Promise<void>;
  updateLocation: (lat: number, lng: number, locationNameOverride?: string) => Promise<void>;
  detectGPSAndFetch: () => Promise<void>;
}

let activeWeatherRequest: { key: string; controller: AbortController } | null = null;

export const useWeatherStore = create<WeatherState>()(persist((set, get) => ({
  weather: null,
  loading: false,
  error: null,
  userCoords: null,
  cachedAt: null,
  offlineMode: false,
  ownerId: null,
  locationNotice: null,

  synchronizeOwner: () => {
    const ownerId = useAuthStore.getState().user?.uid ?? null;
    if (ownerId !== get().ownerId) {
      activeWeatherRequest?.controller.abort();
      activeWeatherRequest = null;
      set({ weather: null, userCoords: null, cachedAt: null, offlineMode: false, loading: false, error: null, locationNotice: null, ownerId });
    }
  },

  fetchWeather: async (lat = 12.9716, lng = 77.5946, locationNameOverride) => {
    get().synchronizeOwner();
    const key = `${get().ownerId}:${lat}:${lng}`;
    if (activeWeatherRequest?.key === key) return;
    activeWeatherRequest?.controller.abort();
    const controller = new AbortController();
    activeWeatherRequest = { key, controller };
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lng=${lng}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9_000)]),
      });
      if (!res.ok) {
        throw new Error(`Weather fetch failed: ${res.statusText}`);
      }
      const data = await res.json();
      if (data.success && data.weather) {
        let locationName = locationNameOverride || data.weather.locationName;
        if (!locationName) {
          try {
            locationName = await Promise.race([
              reverseGeocodeAddress(lat, lng),
              new Promise<string>((resolve) => setTimeout(() => resolve(`${lat.toFixed(2)}°, ${lng.toFixed(2)}°`), 1000)),
            ]);
          } catch {
            locationName = `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;
          }
        }

        const updatedWeather: DetailedWeatherData = {
          ...data.weather,
          latitude: lat,
          longitude: lng,
          locationName: locationName || data.weather.locationName || "Mandya District, KA",
        };

        if (controller.signal.aborted) return;
        set({
          weather: updatedWeather,
          loading: false,
          userCoords: { lat, lng },
          cachedAt: Date.now(),
          offlineMode: false,
        });
      } else {
        throw new Error(data.error || "Invalid weather payload");
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      const message = err instanceof Error ? err.message : "Failed to load weather data";
      set({
        error: message,
        loading: false,
        offlineMode: Boolean(get().weather),
      });
    } finally {
      if (activeWeatherRequest?.controller === controller) activeWeatherRequest = null;
    }
  },

  updateLocation: async (lat: number, lng: number, locationNameOverride?: string) => {
    get().synchronizeOwner();
    // Only re-fetch if coords changed or weather is not loaded yet
    const current = get().userCoords;
    if (
      current &&
      Math.abs(current.lat - lat) < 0.0001 &&
      Math.abs(current.lng - lng) < 0.0001 &&
      get().weather
    ) {
      return;
    }
    await get().fetchWeather(lat, lng, locationNameOverride);
  },

  detectGPSAndFetch: async () => {
    get().synchronizeOwner();
    set({ locationNotice: null });
    const defaultWeatherRequest = get().weather
      ? Promise.resolve()
      : get().fetchWeather(12.5218, 76.8951, "Mandya District, KA");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      set({ locationNotice: "GPS is unavailable. Search for a location to choose a forecast." });
      await defaultWeatherRequest;
      return;
    }

    // Request GPS while the regional weather request is in flight, so the
    // browser's location wait does not extend the first useful response.
    const locationRequest = new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        () => {
          set({ locationNotice: "GPS is unavailable. Showing the last selected or default location. Search to change it." });
          resolve(null);
        },
        { timeout: 4000, enableHighAccuracy: false, maximumAge: 300000 }
      );
    });

    await defaultWeatherRequest;
    const position = await locationRequest;
    if (position) {
      const { latitude, longitude } = position.coords;
      await get().fetchWeather(latitude, longitude);
    }
  },
}), {
  name: "agrivision-weather-cache",
  storage: createJSONStorage(() => localStorage),
  merge: (persisted, current) => {
    const saved = persisted as Partial<WeatherState>;
    return {
      ...current,
      ...saved,
      weather: saved.weather?.source === "live" ? saved.weather : null,
    };
  },
  partialize: (state) => ({
    weather: state.weather,
    userCoords: state.userCoords,
    cachedAt: state.cachedAt,
    ownerId: state.ownerId,
  }),
}));
