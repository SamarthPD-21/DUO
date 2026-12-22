"use client";

import { useSyncExternalStore } from "react";
import type { UserId } from "@/shared/types";
import { flagKey } from "./timerState";

/**
 * How a finished timer makes itself known: a soft chime made on the fly, a short
 * buzz on phones, and a browser notification only for someone who switched it on.
 */

export type FinishKind = "focus" | "break";
export const TIMER_FINISH_EVENT = "duo:timer-finish";
const PREFS_EVENT = "duo:timer-prefs";

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the choice lasts until reload */
  }
  window.dispatchEvent(new Event(PREFS_EVENT));
}

export function soundOn(owner: UserId): boolean {
  return readLocal(flagKey(owner, "sound")) !== "off";
}

export function setSound(owner: UserId, on: boolean) {
  writeLocal(flagKey(owner, "sound"), on ? "on" : "off");
}

type NotifyState = "unsupported" | "denied" | "off" | "on";

function notifyState(owner: UserId): NotifyState {
  if (typeof window.Notification !== "function") return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && readLocal(flagKey(owner, "notify")) === "on" ? "on" : "off";
}

/** Asked only from an explicit button press. */
export async function enableNotifications(owner: UserId): Promise<void> {
  if (typeof window.Notification !== "function") return;
  let permission = Notification.permission;
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission();
    } catch {
      return;
    }
  }
  writeLocal(flagKey(owner, "notify"), permission === "granted" ? "on" : "off");
}

export function disableNotifications(owner: UserId) {
  writeLocal(flagKey(owner, "notify"), "off");
}

function subscribePrefs(cb: () => void) {
  window.addEventListener(PREFS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PREFS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useAlertPrefs(owner: UserId): { sound: boolean; notify: NotifyState } {
  const snap = useSyncExternalStore(
    subscribePrefs,
    () => `${soundOn(owner) ? 1 : 0}|${notifyState(owner)}`,
    () => "1|unsupported",
  );
  const [sound, notify] = snap.split("|");
  const states: readonly NotifyState[] = ["unsupported", "denied", "off", "on"];
  return { sound: sound === "1", notify: states.find((s) => s === notify) ?? "unsupported" };
}

let audio: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window.AudioContext !== "function") return null;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
    return audio;
  } catch {
    return null;
  }
}

/** Call from a click so a later chime is allowed to play. */
export function primeSound() {
  context();
}

const NOTES: Record<FinishKind, number[]> = {
  focus: [659.25, 783.99, 1046.5],
  break: [783.99, 659.25, 523.25],
};

function chime(kind: FinishKind) {
  const ctx = context();
  if (!ctx) return;
  try {
    NOTES[kind].forEach((freq, i) => {
      const at = ctx.currentTime + i * 0.24;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 1.25);
    });
  } catch {
    /* audio unavailable */
  }
}

function buzz() {
  try {
    if (typeof navigator.vibrate === "function") navigator.vibrate([90, 70, 140]);
  } catch {
    /* not supported */
  }
}

function notify(owner: UserId, kind: FinishKind) {
  if (notifyState(owner) !== "on" || document.hasFocus()) return;
  try {
    const title = kind === "focus" ? "Focus done" : "Break over";
    const body = kind === "focus" ? "Nicely done. Your minutes are ready." : "Ready when you are.";
    new Notification(title, { body, tag: "duo-timer" });
  } catch {
    /* some phones only notify through a service worker */
  }
}

export function announceFinish(owner: UserId, kind: FinishKind) {
  if (soundOn(owner)) chime(kind);
  buzz();
  notify(owner, kind);
  window.dispatchEvent(new CustomEvent<FinishKind>(TIMER_FINISH_EVENT, { detail: kind }));
}
