// Keeps the iPad screen on while the app is open (otherwise Auto-Lock would
// end the TV mirroring mid-game). The browser drops the lock whenever the
// page is hidden, so it's re-requested when the page becomes visible again.

let sentinel = null;
let wanted = false;

export async function acquire() {
  wanted = true;
  if (sentinel || !("wakeLock" in navigator)) return;
  try {
    sentinel = await navigator.wakeLock.request("screen");
    sentinel.addEventListener("release", () => {
      sentinel = null;
    });
  } catch {
    // Not allowed right now (e.g. no user gesture yet); retried later.
  }
}

document.addEventListener("visibilitychange", () => {
  if (wanted && document.visibilityState === "visible") acquire();
});
