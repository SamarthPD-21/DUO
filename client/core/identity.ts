import type { UserId } from "@/shared/types";
import { clearOwnedStorage, dropForeignState } from "@/client/timer/timerState";

let owner: UserId | null = null;
let cleanedFor: UserId | null = null;
let switching = false;

/**
 * Names who this tab was built for, so requests carry it from the very first fetch.
 * It only records the name and touches no storage, so the shell calls it while rendering,
 * before any child mounts and loads data.
 */
export function claimSignedInOwner(id: UserId) {
  if (typeof window === "undefined" || switching) return;
  owner = id;
}

/** Records who this tab was built for and forgets anything stored by someone else. */
export function setSignedInOwner(id: UserId) {
  claimSignedInOwner(id);
  if (cleanedFor === id) return;
  cleanedFor = id;
  dropForeignState(id);
}

/** Who this tab was built for; sent with every request so the server can refuse a swapped session. */
export function signedInOwner(): UserId | null {
  return owner;
}

/**
 * Someone else signed in since this tab was built. Their session must never see
 * or submit this person's drafts, timers or unsaved entries, so all of it is
 * dropped and the page is rebuilt for whoever is signed in now.
 */
export function ownerSwitched() {
  if (switching || typeof window === "undefined") return;
  switching = true;
  owner = null;
  cleanedFor = null;
  clearOwnedStorage();
  window.location.reload();
}
