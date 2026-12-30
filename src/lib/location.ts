export function shortLocation(name: string | null | undefined) {
  if (!name) return "Location unavailable";
  const parts = name
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 2) return name;
  return `${parts[0]}, ${parts[1]}`;
}

export async function getGps(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("GPS is not available on this device"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error(err.message || "Could not read GPS")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

export async function reverseGeocode(lat: number, lng: number) {
  const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
  const data = (await res.json()) as { locationName?: string };
  return data.locationName || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export async function serverNow() {
  const res = await fetch("/api/time", { cache: "no-store" });
  const data = (await res.json()) as { serverTime: string };
  return data.serverTime;
}
