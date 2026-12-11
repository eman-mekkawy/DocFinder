import { useCallback, useEffect, useState } from 'react';
import { getLocalCatalogFallback, loadCatalog } from '../services/catalogApi';

export function useCatalog() {
  const [catalog, setCatalog] = useState(() => ({
    clinics: [],
    doctors: [],
    specialties: getLocalCatalogFallback().specialties,
  }));
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    loadCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active) setCatalog(getLocalCatalogFallback());
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadTick]);

  return { catalog, setCatalog, loading, reload };
}