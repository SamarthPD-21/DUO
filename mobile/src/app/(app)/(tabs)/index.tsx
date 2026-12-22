import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { hourIn } from '@/lib/format'
import { useLive } from '@/lib/live'
import { useMe } from '@/lib/session'
import { c } from '@/lib/theme'
import { Screen, Loading } from '@/ui/Screen'
import { Button } from '@/ui/Press'
import { Hearts } from '@/ui/Hearts'
import { Icon } from '@/ui/Icon'
import { useToast } from '@/ui/Toast'
import { Header, DuoStrip } from '@/today/Header'
import { Intention } from '@/today/Intention'
import { FocusCard } from '@/today/Focus'
import { MyTasks, PartnerTasks } from '@/today/Tasks'
import { CheckinSheet } from '@/today/Checkin'

export default function Today() {
  const me = useMe()
  const load = useCallback((signal: AbortSignal) => api.day(me.today, signal), [me.today])
  const { data: day, error, refresh, pull, refreshing, setData } = useLive(load, me.today)
  const [checkin, setCheckin] = useState(false)
  const [burst, setBurst] = useState(0)
  const toast = useToast()
  const params = useLocalSearchParams<{ checkin?: string }>()

  useEffect(() => {
    if (params.checkin && day) {
      setCheckin(true)
      router.setParams({ checkin: undefined })
    }
  }, [params.checkin, day])

  if (!day) return error ? <Screen error={error} onRetry={refresh}>{null}</Screen> : <Loading />
  const evening = hourIn(me.timeZone) >= 18

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={refreshing} onRefresh={pull} error={error} onRetry={refresh}>
        <Header day={day} />
        <DuoStrip day={day} />
        <Intention day={day} index={1} />
        <FocusCard day={day} index={2} />
        <MyTasks
          day={day}
          setDay={setData}
          index={3}
          onAllDone={() => {
            setBurst(Date.now())
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            toast({ tone: 'love', title: 'Everything done today 🎉', body: `${me.partner.nickname} will see your wall light up.` })
          }}
        />
        <PartnerTasks day={day} index={4} onCheer={() => router.push('/cheers')} />
        <Button
          kind={evening && !day.checkin ? 'primary' : 'ghost'}
          color={evening && !day.checkin ? c.night : c.pine}
          icon={<Icon name="moon" size={18} color={evening && !day.checkin ? c.paper : c.pine} />}
          title={day.checkin ? 'View check-in' : 'Evening check-in'}
          onPress={() => setCheckin(true)}
        />
      </Screen>
      <Hearts burst={burst} />
      <CheckinSheet day={day} open={checkin} onClose={() => setCheckin(false)} />
    </View>
  )
}
