'use client';

import { useEffect, useState } from 'react';
import { pollDelay } from './board-model';

export function useBoardPoll<T>(
  load: (signal: AbortSignal) => Promise<T>,
  interval: number,
  maximum: number,
  onSuccess?: (data: T) => void,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const next = await load(controller.signal);
        if (controller.signal.aborted) return;
        failures = 0;
        setData(next);
        setError(false);
        onSuccess?.(next);
      } catch {
        if (controller.signal.aborted) return;
        failures++;
        setError(true);
      }
      timer = setTimeout(check, pollDelay(interval, maximum, failures));
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [load, interval, maximum, onSuccess]);

  return { data, error };
}
