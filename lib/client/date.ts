export const TZ = "Asia/Kolkata";

const dateOnly = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const longDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});

const fullDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
});

const hourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  hour12: false,
});

export function todayISO(): string {
  return dateOnly.format(new Date());
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatShortDate(iso: string): string {
  return longDate.format(parseISO(iso));
}

export function formatLongDate(iso: string): string {
  return fullDate.format(parseISO(iso));
}

export function relativeDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  if (iso === addDays(today, 1)) return "Tomorrow";
  return formatShortDate(iso);
}

export function isToday(iso: string): boolean {
  return iso === todayISO();
}

export function weekdayInitial(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "narrow",
  }).format(parseISO(iso));
}

export interface Greeting {
  label: string;
  emoji: string;
}

export function getGreeting(): Greeting {
  const hour = Number(hourFormat.format(new Date()));
  if (hour < 5) return { label: "Late night grind", emoji: "🌙" };
  if (hour < 12) return { label: "Good morning", emoji: "☀️" };
  if (hour < 17) return { label: "Good afternoon", emoji: "🌤️" };
  if (hour < 21) return { label: "Good evening", emoji: "🌆" };
  return { label: "Night shift", emoji: "🌙" };
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function timeAgo(epochMs: number): string {
  const diff = Math.max(0, new Date().getTime() - epochMs);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(epochMs));
}
