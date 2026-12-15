import type { Focus, Note } from "../types";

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
/** A 409 that names the field responsible, e.g. "pinned" when a day already has three pinned tasks. */
export class FieldConflict extends HttpError {
  readonly field: string;
  constructor(field: string) {
    super(409, "conflict");
    this.field = field;
  }
}
/** A focus replay whose request id was already stored with a different body; carries the stored record. */
export class FocusConflict extends HttpError {
  readonly focus: Focus;
  constructor(focus: Focus) {
    super(409, "conflict");
    this.focus = focus;
  }
}
