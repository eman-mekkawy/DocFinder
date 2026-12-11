import { useCallback, useEffect, useState } from 'react';
import { clinicManagerApi } from '../services/clinicManagerApi';

export function useClinicProfile() {
  const [clinic, setClinic] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => {
    setReloadTick((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError('');
    });

    clinicManagerApi
      .getClinic()
      .then((data) => {
        if (!active) return;
        setClinic(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load the clinic profile');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadTick]);

  return { clinic, setClinic, loading, error, reload };
}
