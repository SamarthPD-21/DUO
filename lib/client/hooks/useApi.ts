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

type Patch<T> = (previous: T | null) => T | null;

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
 * A load that overlaps an optimistic mutation is merged with that mutation
 * instead of being thrown away.
 */
export function useApi<T>(key: string, load: () => Promise<T>): ApiResource<T> {
  const loadRef = useRef(load);
  const versionRef = useRef(0);
  const patchesRef = useRef<Patch<T>[]>([]);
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
    const versionAtStart = versionRef.current;
    const patchAtStart = patchesRef.current.length;

    loadRef
      .current()
      .then((data) => {
        if (!alive) return;
        const pending = patchesRef.current.slice(patchAtStart);
        if (versionAtStart === versionRef.current) {
          patchesRef.current = [];
          setState({ key: currentKey, nonce: currentNonce, data, error: null });
          return;
        }
        const merged = pending.reduce<T | null>(
          (value, patch) => patch(value),
          data,
        );
        patchesRef.current = pending;
        setState({
          key: currentKey,
          nonce: currentNonce,
          data: merged,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!alive) return;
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
      const patch: Patch<T> =
        typeof updater === "function"
          ? (updater as Patch<T>)
          : () => updater;
      versionRef.current += 1;
      patchesRef.current.push(patch);
      setState((previous) => ({ ...previous, data: patch(previous.data) }));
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
