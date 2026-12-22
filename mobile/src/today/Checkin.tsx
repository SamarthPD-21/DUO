import { useEffect, useState } from 'react'
import { View } from 'react-native'
import type { Checkin, Day } from '@duo/types'
import { api, errorText } from '@/lib/api'
import { dataChanged } from '@/lib/live'
import { c, f } from '@/lib/theme'
import { Sheet } from '@/ui/Sheet'
import { Txt } from '@/ui/Txt'
import { Field } from '@/ui/Field'
import { Button, Press } from '@/ui/Press'
import { useToast } from '@/ui/Toast'

const EMPTY: Checkin = { energy: 3, mood: 3, hours: 0, wins: '', blockers: '', tomorrow: '' }
const FACES = ['😫', '😕', '😐', '🙂', '😄']
const BOLTS = ['🪫', '🔋', '⚡', '⚡⚡', '🚀']

function Scale({ label, value, set, marks }: { label: string; value: number; set: (n: number) => void; marks: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt v="meta">{label}</Txt>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {marks.map((m, i) => {
          const on = value === i + 1
          return (
            <Press key={i} onPress={() => set(i + 1)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${label} ${i + 1} of 5`}
              style={{ flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.mint : c.tint, borderWidth: on ? 2 : 0, borderColor: c.pine }}>
              <Txt style={{ fontSize: 20 }}>{m}</Txt>
            </Press>
          )
        })}
      </View>
    </View>
  )
}

export function CheckinSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  const [form, setForm] = useState<Checkin>(day.checkin ?? EMPTY)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => {
    if (open) setForm(day.checkin ?? EMPTY)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Checkin>(k: K, v: Checkin[K]) => setForm((p) => ({ ...p, [k]: v }))

  async function save() {
    setBusy(true)
    try {
      await api.saveCheckin(day.date, form)
      dataChanged()
      toast({ tone: 'ok', title: 'Checked in. Sleep well 🌙' })
      onClose()
    } catch (err) {
      toast({ tone: 'err', title: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Evening check-in">
      <Scale label="Mood" value={form.mood} set={(n) => set('mood', n)} marks={FACES} />
      <Scale label="Energy" value={form.energy} set={(n) => set('energy', n)} marks={BOLTS} />
      <View style={{ gap: 6 }}>
        <Txt v="meta">Hours of real work</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Press onPress={() => set('hours', Math.max(0, form.hours - 0.5))} accessibilityLabel="Less" style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="h1">−</Txt>
          </Press>
          <Txt v="title" style={{ minWidth: 70, textAlign: 'center', fontFamily: f.bold }} accessibilityLiveRegion="polite">{form.hours}h</Txt>
          <Press onPress={() => set('hours', Math.min(24, form.hours + 0.5))} accessibilityLabel="More" style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="h1">+</Txt>
          </Press>
        </View>
      </View>
      <Field label="Wins" multiline value={form.wins} onChangeText={(t) => set('wins', t)} maxLength={2000} placeholder="What went well?" />
      <Field label="Blockers" multiline value={form.blockers} onChangeText={(t) => set('blockers', t)} maxLength={2000} placeholder="What got in the way?" />
      <Field label="Tomorrow" multiline value={form.tomorrow} onChangeText={(t) => set('tomorrow', t)} maxLength={2000} placeholder="First thing tomorrow" />
      <Button title={day.checkin ? 'Update check-in' : 'Save check-in'} busy={busy} onPress={save} />
    </Sheet>
  )
}
