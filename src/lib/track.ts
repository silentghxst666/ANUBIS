// Browser side of the visit counter: no cookies, nothing stored on the visitor's device.
export type TrackEvent = "view" | "cart" | "instagram" | "request";

export function track(event: TrackEvent, { referrer = "", size = "" } = {}) {
  if (navigator.webdriver) return;
  const body = JSON.stringify({ event, path: location.pathname, referrer, size, utm: new URLSearchParams(location.search).get("utm_source") ?? "" });
  // Survives the page being closed, which matters for clicks that leave the site.
  if (!navigator.sendBeacon?.("/api/visit", body)) {
    void fetch("/api/visit", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}
