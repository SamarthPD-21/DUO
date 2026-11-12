"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went sideways. Try again.";
}

interface InternalState<T> {
  data: T | null;
  key: string | null;
  nonce: number;
  error: string | null;
}

export interface ApiResource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: (updater: T | ((previous: T | null) => T | null)) => void;
}

/**
 * Small client-side resource hook. `key` identifies the request (for example
 * `tasks:2026-11-12`), so changing the key flips `loading` automatically while
 * the new request is in flight.
 */
export function useApi<T>(key: string, load: () => Promise<T>): ApiResource<T> {
  const loadRef = useRef(load);
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<InternalState<T>>({
    data: null,
    key: null,
    nonce: -1,
    error: null,
  });

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let alive = true;
    const currentKey = key;
    const currentNonce = nonce;
    loadRef
      .current()
      .then((data) => {
        if (!alive) return;
        setState({ data, key: currentKey, nonce: currentNonce, error: null });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setState((previous) => ({
          ...previous,
          key: currentKey,
          nonce: currentNonce,
          error: errorMessage(error),
        }));
      });
    return () => {
      alive = false;
    };
  }, [key, nonce]);

  const reload = useCallback(() => {
    setNonce((value) => value + 1);
  }, []);

  const setData = useCallback(
    (updater: T | ((previous: T | null) => T | null)) => {
      setState((previous) => ({
        ...previous,
        data:
          typeof updater === "function"
            ? (updater as (previous: T | null) => T | null)(previous.data)
            : updater,
      }));
    },
    [],
  );

  const loading = state.key !== key || state.nonce !== nonce;

  return {
    data: state.data,
    loading,
    error: loading ? null : state.error,
    reload,
    setData,
  };
}
