"use client";

import { api } from "@/client/core/api";
import { clockMinutes, zoneClock } from "@/client/core/dates";
import { EditorSheet } from "@/client/ui/EditorSheet";
import { Checkbox, Field, FieldPair, Select, TrackSelect } from "@/client/ui/fields";
import type { Block, BlockInput, IsoDate, Me, Track } from "@/shared/types";
import { BLOCK_KINDS } from "./options";
import { useRecordEditor, type EditorProps } from "./useRecordEditor";
import { clockLabel } from "./weekInsights";

type BlockDraft = BlockInput & { done: boolean };

const NEW_BLOCK_MINUTES = 30;
const LAST_START = 23 * 60;

/** The next full hour today, or nine in the morning. */
function suggestedStart(date: IsoDate, me: Me): number {
  const nextHour = Math.floor(clockMinutes(zoneClock(Date.now(), me.timeZone).time) / 60 + 1) * 60;
  return date === me.today && nextHour <= LAST_START ? nextHour : 9 * 60;
}

const draftOf = ({ date, start, end, title, trackId, kind, done }: Block): BlockDraft => ({
  date,
  start,
  end,
  title,
  trackId,
  kind,
  done,
});

/** Only updates carry `done`; new blocks start open. */
const newBlock = ({ date, start, end, title, trackId, kind }: BlockDraft): BlockInput => ({
  date,
  start,
  end,
  title,
  trackId,
  kind,
});

export function BlockSheet(
  props: EditorProps<Block> & {
    me: Me;
    date: IsoDate;
    tracks: Track[];
    /** Set when planning a study session together from the suggestion. */
    studyAt?: string;
  },
) {
  const { record, me, date, tracks, studyAt, onClose } = props;
  const { editor, draft, set, save, saveAsNew, remove } = useRecordEditor<Block, BlockDraft>(props, {
    initial: () => {
      if (record) return draftOf(record);
      const start = studyAt ? clockMinutes(studyAt) : suggestedStart(date, me);
      return {
        date,
        start: clockLabel(start),
        end: clockLabel(start + NEW_BLOCK_MINUTES),
        title: studyAt ? "Study together" : "",
        trackId: null,
        kind: "focus",
        done: false,
      };
    },
    text: ["title"],
    create: (input) => api.createBlock(newBlock(input)),
    // A block moved to a later day cannot stay done.
    update: (id, patch) =>
      api.updateBlock(id, patch.date && patch.date > me.today ? { ...patch, done: false } : patch),
    remove: api.deleteBlock,
  });
  const readOnly = record !== null && record.userId !== me.id;
  const isFuture = draft.date > me.today;

  return (
    <EditorSheet
      title={record ? (readOnly ? "Block" : "Edit block") : "Add block"}
      what="block"
      moved
      editor={editor}
      canSave={draft.title.trim() !== ""}
      readOnly={readOnly}
      onSave={save}
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      removal={
        record && !readOnly
          ? { description: "This removes the block from the plan.", run: remove }
          : undefined
      }
    >
      {studyAt ? (
        <p className="meta">
          Only on your calendar. Invite {me.partner.nickname} in Chat on Today, and you can each start your
          own Focus timer.
        </p>
      ) : null}
      <Field
        label="Title"
        value={draft.title}
        onChange={(title) => set({ title })}
        required
        maxLength={80}
        disabled={readOnly}
      />
      <FieldPair>
        <Field
          label="Start"
          type="time"
          value={draft.start}
          onChange={(start) => set({ start })}
          disabled={readOnly}
        />
        <Field
          label="End"
          type="time"
          value={draft.end}
          onChange={(end) => set({ end })}
          disabled={readOnly}
        />
      </FieldPair>
      <FieldPair>
        <Field
          label="Date"
          type="date"
          value={draft.date}
          onChange={(next) => set({ date: next })}
          disabled={readOnly}
        />
        <Select
          label="Kind"
          value={draft.kind}
          options={BLOCK_KINDS}
          onChange={(kind) => set({ kind })}
          disabled={readOnly}
        />
      </FieldPair>
      <TrackSelect
        tracks={tracks}
        value={draft.trackId}
        onChange={(trackId) => set({ trackId })}
        disabled={readOnly}
      />
      {record && !editor.gone ? (
        <Checkbox
          label="Done"
          checked={draft.done && !isFuture}
          onChange={(done) => set({ done })}
          disabled={readOnly || isFuture}
        />
      ) : null}
      {record && isFuture ? (
        <p className="meta">Future blocks can be planned now and completed on that day.</p>
      ) : null}
    </EditorSheet>
  );
}
