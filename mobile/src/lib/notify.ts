import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import * as Haptics from 'expo-haptics'
import { api } from './api'

/**
 * Every sound and notification the app makes:
 * - "timer": a focus session ends (scheduled locally, so it rings with the phone locked)
 * - "cheers": the partner sent a cheer (Expo push from the server, plus an in-app poll)
 * - "reminders": a morning intention and an evening check-in nudge
 */

export type Kind = 'timer' | 'cheer' | 'reminder'
const SOUND = 'chime.wav'
const PREFS_KEY = 'duo.prefs'
const PUSH_KEY = 'duo.pushToken'
const REMINDER_IDS_KEY = 'duo.reminderIds'

export type Prefs = { sound: boolean; reminders: boolean }
const DEFAULT_PREFS: Prefs = { sound: true, reminders: true }

export async function loadPrefs(): Promise<Prefs> {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse((await AsyncStorage.getItem(PREFS_KEY)) ?? '{}') }
  } catch {
    return DEFAULT_PREFS
  }
}
export async function savePrefs(prefs: Prefs) {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

let player: AudioPlayer | null = null
let soundOn = true

export function setSoundOn(on: boolean) {
  soundOn = on
}

/** The in-app chime, for when the app is open and the system banner is not shown. */
export function chime() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  if (!soundOn) return
  try {
    if (!player) player = createAudioPlayer(require('../../assets/chime.wav'))
    void player.seekTo(0).then(() => player?.play()).catch(() => {})
  } catch {
    // Audio unavailable (e.g. another app holds it): the haptic still lands.
  }
}

/** Called once at startup. */
export async function setupNotifications() {
  await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {})
  Notifications.setNotificationHandler({
    // While the app is open it shows its own toast and plays its own chime for cheers and timers.
    handleNotification: async (n) => {
      const kind = n.request.content.data?.kind as Kind | undefined
      const own = kind === 'cheer' || kind === 'timer'
      return { shouldShowBanner: !own, shouldShowList: true, shouldPlaySound: !own, shouldSetBadge: false }
    },
  })
  if (Platform.OS === 'android') {
    const base = {
      importance: Notifications.AndroidImportance.HIGH,
      sound: SOUND,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#206149',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    }
    const channel = async (id: string, name: string, extra: object = {}) => {
      try {
        await Notifications.setNotificationChannelAsync(id, { name, ...base, ...extra })
      } catch {
        // Expo Go has no bundled chime file; fall back to the system sound.
        await Notifications.setNotificationChannelAsync(id, { name, ...base, ...extra, sound: 'default' }).catch(() => {})
      }
    }
    await channel('timer', 'Focus timer')
    await channel('cheers', 'Cheers')
    await channel('reminders', 'Daily reminders', { importance: Notifications.AndroidImportance.DEFAULT })
  }
}

export async function permission(ask: boolean): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!ask || !current.canAskAgain) return false
  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  })
  return next.granted
}

export type PushState = 'on' | 'no-permission' | 'not-a-device' | 'needs-build' | 'failed'

/**
 * Registers this phone for partner cheers. Remote push needs a real device and a build that has
 * an EAS project id (Expo Go on Android cannot receive remote pushes at all).
 */
export async function registerPush(): Promise<PushState> {
  if (!(await permission(true).catch(() => false))) return 'no-permission'
  if (!Device.isDevice) return 'not-a-device'
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId
  if (!projectId) return 'needs-build'
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId })
    await api.registerPush(data)
    await AsyncStorage.setItem(PUSH_KEY, data)
    return 'on'
  } catch {
    return 'failed'
  }
}

export async function unregisterPush() {
  const token = await AsyncStorage.getItem(PUSH_KEY)
  if (token) await api.unregisterPush(token).catch(() => {})
  await AsyncStorage.removeItem(PUSH_KEY)
}

export async function scheduleTimerEnd(at: number, title: string, body: string): Promise<string | null> {
  if (at <= Date.now() || !(await permission(false))) return null
  return Notifications.scheduleNotificationAsync({
    content: { title, body, sound: SOUND, data: { kind: 'timer' } },
    // An alarm-clock alarm is never deferred by Android's battery saving, so the chime is on time.
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'timer', delivery: 'alarmClock' },
  }).catch(() => null)
}

export async function cancel(id: string | null | undefined) {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {})
}

let reminderChain: Promise<unknown> = Promise.resolve()

/** Morning intention (09:00) and evening check-in (21:00), in the phone's local time. */
export function setReminders(on: boolean, partnerName: string) {
  // Calls run one after another so a late call never leaves an earlier one's reminders behind.
  reminderChain = reminderChain.then(() => applyReminders(on, partnerName)).catch(() => {})
  return reminderChain
}

/** On sign-out: no timer, reminder or test notification may ring for the person who left. */
export async function cancelEverything() {
  await setReminders(false, '')
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {})
}

async function applyReminders(on: boolean, partnerName: string) {
  const old: string[] = JSON.parse((await AsyncStorage.getItem(REMINDER_IDS_KEY)) ?? '[]')
  await Promise.all(old.map(cancel))
  await AsyncStorage.removeItem(REMINDER_IDS_KEY)
  if (!on || !(await permission(false))) return
  const daily = (hour: number, title: string, body: string) =>
    Notifications.scheduleNotificationAsync({
      content: { title, body, sound: SOUND, data: { kind: 'reminder', to: hour < 12 ? '/' : '/?checkin=1' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'reminders' },
    })
  const ids = await Promise.all([
    daily(9, 'Good morning ☀️', `Set today’s intention. ${partnerName} can see it.`),
    daily(21, 'How did today go?', 'Two minutes for your check-in.'),
  ])
  await AsyncStorage.setItem(REMINDER_IDS_KEY, JSON.stringify(ids))
}

/** Android 12+: without exact alarms the timer may ring minutes late. Always true elsewhere. */
export async function exactAlarms(ask: boolean): Promise<boolean> {
  if (Platform.OS !== 'android') return true
  try {
    if ((await Notifications.getExactAlarmPermissionsAsync()).granted) return true
    return ask ? (await Notifications.requestExactAlarmPermissionsAsync()).granted : false
  } catch {
    return true
  }
}

export async function testNotification() {
  if (!(await permission(true))) return false
  await Notifications.scheduleNotificationAsync({
    content: { title: 'DUO', body: 'Chimes are working 🔔', sound: SOUND, data: { kind: 'reminder' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: 'reminders' },
  })
  return true
}
