const DEVICE_KEY = "attendance-device-id";

/** Off while testing. Set to true after running db/device-lock.sql. */
export const DEVICE_LOCK_ENABLED = false;

export function getDeviceId() {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    const match = document.cookie.match(/(?:^|; )attendance-device-id=([^;]+)/);
    id = match?.[1] ?? crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  document.cookie = `${DEVICE_KEY}=${id}; path=/; max-age=31536000; SameSite=Lax`;
  return id;
}

export function shortDeviceId(id: string) {
  return id.slice(0, 8);
}
