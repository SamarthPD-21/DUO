import type { Me, UserId } from "../types";

export const PEOPLE: Record<UserId, Omit<Me, "partner">> = {
  samu: { id: "samu", name: "Samarth", nickname: "Samu" },
  sansu: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
};

export function partnerOf(user: UserId): UserId {
  return user === "samu" ? "sansu" : "samu";
}
