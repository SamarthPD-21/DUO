import type { Failure } from "../types";
export const conflictResponse: Failure = {
  error: "conflict",
  field: "note",
  note: {
    id: 1,
    title: "Shared note",
    body: "Current server text",
    pinned: false,
    createdBy: "sansu",
    updatedBy: "sansu",
    updatedAt: 1765768000000,
    version: 2,
    createdAt: 1765760000000,
  },
};
