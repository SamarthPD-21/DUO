"use client";

import { api } from "@/client/core/api";
import { EditorSheet } from "@/client/ui/EditorSheet";
import { Field, FieldPair, Select, TextArea } from "@/client/ui/fields";
import type { ClassInput, ClassSlot } from "@/shared/types";
import { WEEKDAY_OPTIONS, WHO } from "./options";
import { useRecordEditor, type EditorProps } from "./useRecordEditor";

const NEW: ClassInput = {
  title: "",
  weekday: 1,
  start: "09:00",
  end: "10:00",
  location: "",
  who: "both",
  note: "",
};

const inputOf = ({ title, weekday, start, end, location, who, note }: ClassSlot): ClassInput => ({
  title,
  weekday,
  start,
  end,
  location,
  who,
  note,
});

export function ClassSheet(props: EditorProps<ClassSlot>) {
  const { record, onClose } = props;
  const { editor, draft, set, save, saveAsNew, remove } = useRecordEditor(props, {
    initial: () => (record ? inputOf(record) : NEW),
    text: ["title", "location", "note"],
    create: api.createClass,
    update: api.updateClass,
    remove: api.deleteClass,
  });

  return (
    <EditorSheet
      title={record ? "Edit class" : "Add class"}
      what="class"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      onSave={save}
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      removal={record ? { description: "This removes the whole weekly series.", run: remove } : undefined}
    >
      {record && !editor.gone ? (
        <p className="meta text-clay">This changes the whole weekly series.</p>
      ) : null}
      <Field label="Title" value={draft.title} onChange={(title) => set({ title })} required maxLength={80} />
      <FieldPair>
        <Select
          label="Weekday"
          value={draft.weekday}
          options={WEEKDAY_OPTIONS}
          onChange={(weekday) => set({ weekday })}
        />
        <Select label="Who" value={draft.who} options={WHO} onChange={(who) => set({ who })} />
      </FieldPair>
      <FieldPair>
        <Field label="Start" type="time" value={draft.start} onChange={(start) => set({ start })} />
        <Field label="End" type="time" value={draft.end} onChange={(end) => set({ end })} />
      </FieldPair>
      <Field
        label="Location"
        value={draft.location}
        onChange={(location) => set({ location })}
        maxLength={80}
      />
      <TextArea label="Note" value={draft.note} onChange={(note) => set({ note })} maxLength={500} />
    </EditorSheet>
  );
}
