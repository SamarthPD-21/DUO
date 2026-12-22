import { useState } from 'react'
import { ActionSheetIOS, Alert, Platform, TextInput, View } from 'react-native'
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated'
import type { Day, Task } from '@duo/types'
import { api, errorText } from '@/lib/api'
import { addDays, minutesLabel } from '@/lib/format'
import { dataChanged } from '@/lib/live'
import { c, f, personColor, radius } from '@/lib/theme'
import { useTimer } from '@/lib/timer'
import { Card } from '@/ui/Card'
import { Check } from '@/ui/Check'
import { Icon } from '@/ui/Icon'
import { Press, Button } from '@/ui/Press'
import { Txt } from '@/ui/Txt'
import { useToast } from '@/ui/Toast'

type Props = { day: Day; setDay: (d: Day) => void; onAllDone: () => void; index: number }

function withTask(day: Day, id: number, patch: Partial<Task> | null): Day {
  const me = day.me.id
  const tasks = day.members[me].tasks
  const next = patch === null ? tasks.filter((t) => t.id !== id) : tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))
  return { ...day, members: { ...day.members, [me]: { ...day.members[me], tasks: next } } }
}

function choose(title: string, options: { label: string; destructive?: boolean; run: () => void }[]) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...options.map((o) => o.label), 'Cancel'], cancelButtonIndex: options.length, destructiveButtonIndex: options.findIndex((o) => o.destructive) },
      (i) => options[i]?.run(),
    )
  } else {
    // Android alerts hold at most three buttons; with three options, back or a tap outside cancels.
    const buttons = options.map((o) => ({ text: o.label, style: o.destructive ? ('destructive' as const) : ('default' as const), onPress: o.run }))
    Alert.alert(title, undefined, buttons.length < 3 ? [...buttons, { text: 'Cancel', style: 'cancel' as const }] : buttons, { cancelable: true })
  }
}

export function MyTasks({ day, setDay, onAllDone, index }: Props) {
  const me = day.me.id
  const tasks = day.members[me].tasks
  const toast = useToast()
  const timer = useTimer()
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const isToday = day.date === day.me.today
  const done = tasks.filter((t) => t.done).length

  async function add() {
    const t = title.trim()
    if (!t || busy) return
    setBusy(true)
    try {
      const task = await api.createTask({ date: day.date, title: t, trackId: null, estMinutes: 25, priority: 2, pinned: false })
      setDay({ ...day, members: { ...day.members, [me]: { ...day.members[me], tasks: [...tasks, task] } } })
      setTitle('')
      dataChanged()
    } catch (err) {
      toast({ tone: 'err', title: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  async function toggle(task: Task) {
    const next = !task.done
    setDay(withTask(day, task.id, { done: next }))
    if (next && tasks.every((t) => t.id === task.id || t.done)) onAllDone()
    try {
      await api.updateTask(task.id, { done: next })
      dataChanged()
    } catch (err) {
      setDay(withTask(day, task.id, { done: task.done }))
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  async function act(run: () => Promise<unknown>, optimistic: Day) {
    const before = day
    setDay(optimistic)
    try {
      await run()
      dataChanged()
    } catch (err) {
      setDay(before)
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  function menu(task: Task) {
    choose(task.title, [
      ...(isToday && !task.done
        ? [{ label: `Focus on this (${task.estMinutes}m)`, run: () => void timer.start({ minutes: task.estMinutes, taskId: task.id, trackId: task.trackId, label: task.title }) }]
        : []),
      { label: 'Move to tomorrow', run: () => void act(() => api.updateTask(task.id, { date: addDays(day.date, 1) }), withTask(day, task.id, null)) },
      { label: 'Delete', destructive: true, run: () => void act(() => api.deleteTask(task.id), withTask(day, task.id, null)) },
    ])
  }

  async function carry() {
    const open = day.yesterdayOpen
    try {
      await Promise.all(open.map((t) => api.updateTask(t.id, { date: day.date })))
      toast({ tone: 'ok', title: `Brought ${open.length} over from yesterday` })
    } catch (err) {
      toast({ tone: 'err', title: errorText(err) })
    }
    dataChanged()
  }

  return (
    <Card index={index} title={`My list · ${done}/${tasks.length}`}>
      <View style={{ gap: 2 }}>
        {tasks.map((task) => (
          <Animated.View key={task.id} entering={FadeInDown.springify().damping(18)} exiting={FadeOut.duration(150)} layout={LinearTransition.springify().damping(20)}>
            <Press haptic={false} scaleTo={0.98} onLongPress={() => menu(task)} onPress={() => menu(task)} accessibilityLabel={`${task.title}. Options`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
              <Check done={task.done} label={task.title} color={personColor(me)} onToggle={() => void toggle(task)} />
              <View style={{ flex: 1 }}>
                <Txt style={{ textDecorationLine: task.done ? 'line-through' : 'none', color: task.done ? c.graphite : c.ink }}>{task.title}</Txt>
              </View>
              <Txt v="meta">{minutesLabel(task.estMinutes)}</Txt>
            </Press>
          </Animated.View>
        ))}
        {!tasks.length ? <Txt v="meta" style={{ paddingVertical: 8 }}>Nothing planned yet. What’s one thing for today?</Txt> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Add a task"
          placeholderTextColor={c.graphite}
          accessibilityLabel="New task"
          returnKeyType="done"
          onSubmitEditing={add}
          blurOnSubmit={false}
          maxLength={200}
          style={{ flex: 1, minHeight: 46, borderRadius: radius.input, backgroundColor: c.tint, paddingHorizontal: 14, fontFamily: f.regular, fontSize: 16, color: c.ink }}
        />
        <Press onPress={add} disabled={!title.trim() || busy} accessibilityLabel="Add task"
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: title.trim() ? personColor(me) : c.rule, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" color={c.paper} />
        </Press>
      </View>
      {isToday && day.yesterdayOpen.length ? (
        <Button kind="soft" style={{ marginTop: 10 }} title={`Bring ${day.yesterdayOpen.length} unfinished from yesterday`} onPress={carry} />
      ) : null}
    </Card>
  )
}

export function PartnerTasks({ day, index, onCheer }: { day: Day; index: number; onCheer: () => void }) {
  const partner = day.me.partner
  const m = day.members[partner.id]
  const done = m.tasks.filter((t) => t.done).length
  return (
    <Card index={index} title={`${partner.nickname}’s list · ${done}/${m.tasks.length}`}
      action={<Press onPress={onCheer} accessibilityLabel={`Cheer ${partner.nickname}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name="heart" size={18} color={c.rose} fill={c.rose} />
        <Txt v="meta" style={{ color: c.clay, fontFamily: f.semibold }}>Cheer</Txt>
      </Press>}>
      {m.mission ? <Txt style={{ fontStyle: 'italic', marginBottom: 6 }}>“{m.mission}”</Txt> : null}
      {m.tasks.map((t) => (
        <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 }}>
          <Check done={t.done} label={t.title} color={personColor(partner.id)} disabled />
          <Txt style={{ flex: 1, textDecorationLine: t.done ? 'line-through' : 'none', color: t.done ? c.graphite : c.ink }}>{t.title}</Txt>
        </View>
      ))}
      {!m.tasks.length ? <Txt v="meta">No tasks yet.</Txt> : null}
    </Card>
  )
}
