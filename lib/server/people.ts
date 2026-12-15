import type { U } from "../types";

export const PEOPLE: Record<U, { id: U; name: string; nickname: string }> = {
  samu: { id: "samu", name: "Samarth", nickname: "Samu" },
  sansu: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
};

export function partnerOf(user: U): U {
  return user === "samu" ? "sansu" : "samu";
}
