export const SUPPORT_MIN_LAUNCHES = 5
export const SUPPORT_SNOOZE_MS = 90 * 24 * 60 * 60 * 1000

const LAUNCHES_KEY = 'skills-manager-launches'
const DISMISSED_KEY = 'skills-manager-support-dismissed'

export function shouldShowSupport(launches: number, dismissedAt: number | null, now: number): boolean {
  if (launches < SUPPORT_MIN_LAUNCHES) return false
  return dismissedAt === null || now - dismissedAt >= SUPPORT_SNOOZE_MS
}

export function recordLaunch(storage: Storage = localStorage): number {
  const launches = (Number(storage.getItem(LAUNCHES_KEY)) || 0) + 1
  storage.setItem(LAUNCHES_KEY, String(launches))
  return launches
}

export function supportDismissedAt(storage: Storage = localStorage): number | null {
  const value = Number(storage.getItem(DISMISSED_KEY))
  return value > 0 ? value : null
}

export function dismissSupport(now: number, storage: Storage = localStorage) {
  storage.setItem(DISMISSED_KEY, String(now))
}
