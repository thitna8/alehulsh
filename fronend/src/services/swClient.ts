/** Service Worker registration & non-intrusive update lifecycle */

type UpdateListener = (hasUpdate: boolean) => void;

let updateAvailable = false;
let waitingWorker: ServiceWorker | null = null;
const listeners = new Set<UpdateListener>();

function notifyUpdateListeners() {
  listeners.forEach((cb) => cb(updateAvailable));
}

export function subscribeSWUpdate(cb: UpdateListener): () => void {
  listeners.add(cb);
  cb(updateAvailable);
  return () => {
    listeners.delete(cb);
  };
}

export function applyServiceWorkerUpdate(): void {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  } else {
    window.location.reload();
  }
}

export function registerServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!window.isSecureContext) return;

  window.addEventListener("load", () => {
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (registration.waiting) {
          waitingWorker = registration.waiting;
          updateAvailable = true;
          notifyUpdateListeners();
        }

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              waitingWorker = registration.waiting || installing;
              updateAvailable = true;
              notifyUpdateListeners();
            }
          });
        });
      })
      .catch(() => {
        // Registration blocked or unsupported
      });
  });
}
