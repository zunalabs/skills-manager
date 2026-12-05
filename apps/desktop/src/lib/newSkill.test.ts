import { describe, expect, it } from 'vitest'
import { buildSkillMd, toSkillName } from './newSkill'
import { validateSkillMd } from './frontmatter'

describe('toSkillName', () => {
  it('turns a title into a valid skill name', () => {
    expect(toSkillName('  Review PRs: the Team way! ')).toBe('review-prs-the-team-way')
    expect(toSkillName('---')).toBe('')
    expect(toSkillName('a'.repeat(70)).length).toBe(64)
  })
})

describe('buildSkillMd', () => {
  it('writes frontmatter that passes validation', () => {
    const md = buildSkillMd('review-prs', 'Use when reviewing a pull request: check tests first.', 'workflow')
    expect(md).toMatch(/^---\nname: review-prs\n/)
    expect(md).toContain('# Review Prs')
    expect(md).toContain('## Steps')
    expect(validateSkillMd(md, 'review-prs')).toEqual([])
  })
})
