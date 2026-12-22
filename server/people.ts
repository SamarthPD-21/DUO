import type { UserId } from "@/shared/types";

export const USERS: readonly UserId[] = ["samu", "sansu"];

export const PEOPLE: Record<UserId, { id: UserId; name: string; nickname: string }> = {
  samu: { id: "samu", name: "Samarth", nickname: "Samu" },
  sansu: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
};

export function partnerOf(user: UserId): UserId {
  return user === "samu" ? "sansu" : "samu";
}

/** Builds a value for each person. */
export function forBoth<T>(build: (user: UserId) => T): Record<UserId, T> {
  return { samu: build("samu"), sansu: build("sansu") };
}
