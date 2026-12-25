import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../lib/axios";
import { adminApi } from "./adminApi";

/** Loads one admin URL, and again whenever it changes, reload() is called or everyMs passes (only while the tab is open). Old answers never replace newer ones. */
export const useAdminData = <T,>(url: string, everyMs?: number) => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    try {
      const response = await adminApi.get<T>(url);
      if (request !== latest.current) return;
      setData(response.data);
      setError(null);
    } catch (err) {
      if (request === latest.current) setError(errorMessage(err, "Could not load this page"));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  useEffect(() => {
    if (!everyMs) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, everyMs);
    return () => clearInterval(timer);
  }, [everyMs, reload]);

  return { data, error, loading, reload };
};
