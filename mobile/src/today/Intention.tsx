import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import type { Day } from '@duo/types'
import { api, errorText } from '@/lib/api'
import { dataChanged } from '@/lib/live'
import { c, f } from '@/lib/theme'
import { Card } from '@/ui/Card'
import { Txt } from '@/ui/Txt'
import { Press } from '@/ui/Press'
import { useToast } from '@/ui/Toast'

export function Intention({ day, index }: { day: Day; index: number }) {
  const saved = day.members[day.me.id].mission
  const [text, setText] = useState(saved)
  const [editing, setEditing] = useState(false)
  const toast = useToast()
  useEffect(() => {
    if (!editing) setText(saved)
  }, [saved, editing])

  async function save() {
    setEditing(false)
    if (text.trim() === saved) return
    try {
      await api.setIntention(day.date, text.trim())
      dataChanged()
    } catch (err) {
      setText(saved)
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  return (
    <Card index={index} title="Today’s intention">
      {editing ? (
        <View>
          <TextInput
            autoFocus
            value={text}
            onChangeText={setText}
            onBlur={save}
            onSubmitEditing={save}
            returnKeyType="done"
            maxLength={140}
            placeholder="One line that matters today"
            placeholderTextColor={c.graphite}
            accessibilityLabel="Today’s intention"
            style={{ fontFamily: f.semibold, fontSize: 20, color: c.ink, paddingVertical: 4 }}
          />
          <Txt v="meta">{140 - text.length} left</Txt>
        </View>
      ) : (
        <Press haptic={false} scaleTo={0.98} onPress={() => setEditing(true)} accessibilityLabel={saved ? `Intention: ${saved}. Edit` : 'Set today’s intention'}>
          <Txt style={{ fontFamily: f.semibold, fontSize: 20, lineHeight: 26, color: saved ? c.ink : c.graphite }}>
            {saved || 'Tap to set one line that matters today'}
          </Txt>
        </Press>
      )}
    </Card>
  )
}
