import type { Note } from "../types";

export class HttpError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
export class NoteConflict extends HttpError {
  readonly note: Note;
  constructor(note: Note) {
    super(409, "conflict");
    this.note = note;
  }
}
