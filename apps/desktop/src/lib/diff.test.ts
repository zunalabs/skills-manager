import { describe, expect, it } from 'vitest'
import { diffFileSets, diffLines } from './diff'

describe('diffLines', () => {
  it('keeps shared lines and marks edits', () => {
    expect(diffLines('a\nb\nc', 'a\nB\nc')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'add', text: 'B' },
      { type: 'same', text: 'c' },
    ])
  })
})

describe('diffFileSets', () => {
  it('reports added, removed and changed files', () => {
    const changes = diffFileSets({ 'SKILL.md': 'one', 'old.md': 'x' }, { 'SKILL.md': 'two', 'new.md': 'y' })
    expect(changes.map((c) => [c.path, c.status])).toEqual([
      ['SKILL.md', 'changed'],
      ['new.md', 'added'],
      ['old.md', 'removed'],
    ])
    expect(changes[1].lines).toEqual([{ type: 'add', text: 'y' }])
  })

  it('ignores identical files', () => {
    expect(diffFileSets({ a: '1' }, { a: '1' })).toEqual([])
  })
})
