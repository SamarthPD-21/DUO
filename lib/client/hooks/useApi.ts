"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went sideways. Try again.";
}

interface InternalState<T> {
  key: string | null;
  nonce: number;
  data: T | null;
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
 * Keyed client-side resource. Data is only exposed for the active key, so a
 * date switch can never paint the previous day's payload under a new header.
 */
export function useApi<T>(key: string, load: () => Promise<T>): ApiResource<T> {
  const loadRef = useRef(load);
  const mutationRef = useRef(0);
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<InternalState<T>>({
    key: null,
    nonce: -1,
    data: null,
    error: null,
  });

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let alive = true;
    const currentKey = key;
    const currentNonce = nonce;
    const mutationAtStart = mutationRef.current;

    loadRef
      .current()
      .then((data) => {
        if (!alive || mutationRef.current !== mutationAtStart) return;
        setState({ key: currentKey, nonce: currentNonce, data, error: null });
      })
      .catch((error: unknown) => {
        if (!alive || mutationRef.current !== mutationAtStart) return;
        setState((previous) => ({
          key: currentKey,
          nonce: currentNonce,
          data: previous.key === currentKey ? previous.data : null,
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
      mutationRef.current += 1;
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
    data: state.key === key ? state.data : null,
    loading,
    error: loading ? null : state.error,
    reload,
    setData,
  };
}
