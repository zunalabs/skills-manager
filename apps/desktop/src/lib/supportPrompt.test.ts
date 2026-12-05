import { describe, expect, it } from 'vitest'
import { SUPPORT_MIN_LAUNCHES, SUPPORT_SNOOZE_MS, shouldShowSupport } from './supportPrompt'

describe('shouldShowSupport', () => {
  const now = 1_800_000_000_000

  it('waits until the app has been opened a few times', () => {
    expect(shouldShowSupport(SUPPORT_MIN_LAUNCHES - 1, null, now)).toBe(false)
    expect(shouldShowSupport(SUPPORT_MIN_LAUNCHES, null, now)).toBe(true)
  })

  it('stays hidden after dismissal until the snooze ends', () => {
    expect(shouldShowSupport(50, now - 1000, now)).toBe(false)
    expect(shouldShowSupport(50, now - SUPPORT_SNOOZE_MS, now)).toBe(true)
  })
})
