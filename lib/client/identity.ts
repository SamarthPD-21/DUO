import type { U } from '@/lib/types'
import { clearOwnedStorage, dropForeignState } from './timer'

let owner: U | null = null
let switching = false

/** Records who this tab was built for and forgets anything stored by someone else. */
export function setSignedInOwner(id: U) {
  if (owner === id) return
  owner = id
  dropForeignState(id)
}

/** Who this tab was built for; sent with every request so the server can refuse a swapped session. */
export function signedInOwner(): U | null {
  return owner
}

/**
 * Someone else signed in since this tab was built. Their session must never see
 * or submit this person's drafts, timers or unsaved entries, so all of it is
 * dropped and the page is rebuilt for whoever is signed in now.
 */
export function ownerSwitched() {
  if (switching || typeof window === 'undefined') return
  switching = true
  owner = null
  clearOwnedStorage()
  window.location.reload()
}
