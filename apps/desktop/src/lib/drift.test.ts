import { describe, expect, it } from 'vitest'
import { findDrift } from './drift'

describe('findDrift', () => {
  it('reports skills whose copies differ between agents', () => {
    const groups = findDrift([
      { dirName: 'pdf', tool: 'Claude Code', path: '/a/pdf', hash: '1' },
      { dirName: 'pdf', tool: 'Cursor', path: '/b/pdf', hash: '2' },
      { dirName: 'pdf', tool: 'Codex', path: '/c/pdf', hash: '1' },
      { dirName: 'git', tool: 'Claude Code', path: '/a/git', hash: '3' },
      { dirName: 'git', tool: 'Cursor', path: '/b/git', hash: '3' },
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ dirName: 'pdf', variants: 2 })
    expect(groups[0].copies.map((c) => c.tool)).toEqual(['Claude Code', 'Cursor', 'Codex'])
  })
})

describe('findDrift scopes', () => {
  it('does not compare same-named skills from different projects', () => {
    const copies = [
      { dirName: 'deploy', tool: 'Claude Code · api', path: '/p/api/.claude/skills/deploy', hash: 'a', scope: '/p/api' },
      { dirName: 'deploy', tool: 'Claude Code · web', path: '/p/web/.claude/skills/deploy', hash: 'b', scope: '/p/web' },
      { dirName: 'deploy', tool: 'Cursor · web', path: '/p/web/.cursor/skills/deploy', hash: 'c', scope: '/p/web' },
    ]
    const groups = findDrift(copies)
    expect(groups).toHaveLength(1)
    expect(groups[0].copies.map((c) => c.tool)).toEqual(['Claude Code · web', 'Cursor · web'])
  })
})
