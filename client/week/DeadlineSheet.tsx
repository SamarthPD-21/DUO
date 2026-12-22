"use client";

import { api } from "@/client/core/api";
import { EditorSheet } from "@/client/ui/EditorSheet";
import { Checkbox, Field, FieldPair, Select, TextArea } from "@/client/ui/fields";
import type { Deadline, DeadlineInput, IsoDate } from "@/shared/types";
import { WHO } from "./options";
import { useRecordEditor, type EditorProps } from "./useRecordEditor";

const inputOf = ({ title, date, who, note, isEstimate }: Deadline): DeadlineInput => ({
  title,
  date,
  who,
  note,
  isEstimate,
});

export function DeadlineSheet(props: EditorProps<Deadline> & { date: IsoDate }) {
  const { record, date, onClose } = props;
  const { editor, draft, set, save, saveAsNew, remove } = useRecordEditor<Deadline, DeadlineInput>(props, {
    initial: () => (record ? inputOf(record) : { title: "", date, who: "both", note: "", isEstimate: false }),
    text: ["title", "note"],
    create: api.createDeadline,
    update: api.updateDeadline,
    remove: api.deleteDeadline,
  });

  return (
    <EditorSheet
      title={record ? "Edit deadline" : "Add deadline"}
      what="deadline"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      onSave={save}
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      removal={record ? { description: "This removes the deadline.", run: remove } : undefined}
    >
      <Field
        label="Title"
        value={draft.title}
        onChange={(title) => set({ title })}
        required
        maxLength={200}
      />
      <FieldPair>
        <Field
          label="Date"
          type="date"
          value={draft.date}
          onChange={(next) => set({ date: next })}
          required
        />
        <Select label="Who" value={draft.who} options={WHO} onChange={(who) => set({ who })} />
      </FieldPair>
      <Checkbox
        label="Estimated date"
        checked={draft.isEstimate}
        onChange={(isEstimate) => set({ isEstimate })}
      />
      <TextArea label="Note" value={draft.note} onChange={(note) => set({ note })} maxLength={2000} />
    </EditorSheet>
  );
}
