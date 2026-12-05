import { useEffect, useState } from "react";
import { applyServiceWorkerUpdate, subscribeSWUpdate } from "../services/swClient";

export function useServiceWorkerUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    return subscribeSWUpdate(setUpdateAvailable);
  }, []);

  return {
    updateAvailable,
    applyUpdate: applyServiceWorkerUpdate,
  };
}
