/**
 * Requests Service Abstraction — mirrors backend.js SOS lifecycle & privacy guarantees.
 * Coarse area (~1 km) is shown before acceptance; exact coordinates unlock only after worker accepts.
 */
import { DEMO_ADDIS_AREAS } from "../data/mockData";

export interface Coords {
  lat: number;
  lng: number;
}

export function toApproxLocation(coords: Coords): Coords {
  return {
    lat: Math.round(coords.lat * 100) / 100,
    lng: Math.round(coords.lng * 100) / 100,
  };
}

export function resolveCurrentLocation(locationSharingEnabled: boolean): Promise<{
  area: string;
  address: string;
  lat: number;
  lng: number;
  simulatedWorkersNearby: number;
}> {
  const fallback = DEMO_ADDIS_AREAS[0];
  if (!locationSharingEnabled || typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({
      area: fallback.name,
      address: fallback.address,
      lat: fallback.lat,
      lng: fallback.lng,
      simulatedWorkersNearby: fallback.simulatedWorkers,
    });
  }

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve({
        area: fallback.name,
        address: fallback.address,
        lat: fallback.lat,
        lng: fallback.lng,
        simulatedWorkersNearby: fallback.simulatedWorkers,
      });
    }, 1800);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({
          area: "Current GPS Area (Addis Ababa)",
          address: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          simulatedWorkersNearby: fallback.simulatedWorkers,
        });
      },
      () => {
        clearTimeout(timer);
        resolve({
          area: fallback.name,
          address: fallback.address,
          lat: fallback.lat,
          lng: fallback.lng,
          simulatedWorkersNearby: fallback.simulatedWorkers,
        });
      },
      { enableHighAccuracy: false, timeout: 1500 }
    );
  });
}

export function getSimulatedNearbyAvailability(): {
  area: string;
  simulatedAvailableCount: number;
  label: string;
} {
  return {
    area: DEMO_ADDIS_AREAS[0].name,
    simulatedAvailableCount: DEMO_ADDIS_AREAS[0].simulatedWorkers,
    label: "Simulated demo availability",
  };
}
