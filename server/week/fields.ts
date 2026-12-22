import {
  boolean,
  date,
  id,
  int,
  nullable,
  oneOf,
  optionalText,
  prose,
  text,
  time,
} from "@/server/http/fields";

const who = oneOf("samu", "sansu", "both");

export const BLOCK_FIELDS = {
  date,
  start: time,
  end: time,
  title: text(80),
  trackId: nullable(id),
  kind: oneOf("focus", "dsa", "class", "other"),
};

export const CLASS_FIELDS = {
  weekday: int(1, 7),
  title: text(80),
  start: time,
  end: time,
  location: optionalText(80),
  who,
  note: optionalText(500),
};

export const DEADLINE_FIELDS = {
  title: text(200),
  date,
  who,
  note: optionalText(2000),
  isEstimate: boolean,
};

export const GOAL_FIELDS = {
  title: text(200),
  description: optionalText(2000),
  trackId: nullable(id),
  targetDate: nullable(date),
  status: oneOf("active", "done"),
};

export const NOTE_FIELDS = {
  title: text(120),
  body: prose(20_000),
  pinned: boolean,
};
