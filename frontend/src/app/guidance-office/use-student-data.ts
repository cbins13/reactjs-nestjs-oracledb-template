import { useCallback, useEffect, useState } from 'react';

/** Loads data for one student. `load` must be a stable function, such as a server action. */
export function useStudentData<T>(load: (id: string) => Promise<T>, id: string) {
  const [request, setRequest] = useState({ keepData: false });
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Ignore the answer if the student was cleared or changed while it was loading.
    let current = true;
    if (!request.keepData) setData(null);
    setFailed(false);
    load(id).then(
      (result) => { if (current) setData(result); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [load, id, request]);

  /** Pass true to leave the current data on screen until the new data arrives. */
  const reload = useCallback((keepData = false) => setRequest({ keepData }), []);
  return { data, failed, reload };
}
