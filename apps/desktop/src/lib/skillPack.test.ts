import { describe, expect, it } from 'vitest'
import { PACK_FORMAT, parsePack } from './skillPack'

const pack = (skills: unknown) => JSON.stringify({ format: PACK_FORMAT, version: 1, name: 'Team', createdAt: '', skills })

describe('parsePack', () => {
  it('reads a valid pack', () => {
    const parsed = parsePack(pack([{ name: 'pdf', files: [{ path: 'SKILL.md', data: 'eA==' }] }]))
    expect(parsed.skills[0].name).toBe('pdf')
  })

  it('rejects other files', () => {
    expect(() => parsePack('{}')).toThrow('not a skill pack')
    expect(() => parsePack('nope')).toThrow('not a skill pack')
  })

  it('rejects paths that escape the skill folder', () => {
    expect(() => parsePack(pack([{ name: 'pdf', files: [{ path: 'SKILL.md', data: '' }, { path: '../x', data: '' }] }]))).toThrow('unsafe')
    expect(() => parsePack(pack([{ name: '../pdf', files: [{ path: 'SKILL.md', data: '' }] }]))).toThrow('invalid skill')
    expect(() => parsePack(pack([{ name: 'pdf', files: [{ path: 'README.md', data: '' }] }]))).toThrow('no SKILL.md')
  })
})
