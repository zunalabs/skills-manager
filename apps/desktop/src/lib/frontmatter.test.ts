import { describe, expect, it } from 'vitest'
import { validateSkillMd } from './frontmatter'

const fields = (content: string, dir?: string) => validateSkillMd(content, dir).map((i) => `${i.level}:${i.field ?? ''}`)

describe('validateSkillMd', () => {
  it('accepts a valid skill', () => {
    expect(validateSkillMd('---\nname: commit-messages\ndescription: Write commit messages.\n---\nDo it.', 'commit-messages')).toEqual([])
  })

  it('requires frontmatter, name and description', () => {
    expect(fields('# Title')).toEqual(['error:'])
    expect(fields('---\nlicense: MIT\n---\nBody')).toEqual(['error:name', 'error:description'])
  })

  it('checks the name format and folder match', () => {
    expect(fields('---\nname: Commit_Messages\ndescription: x\n---\nBody', 'commit-messages')).toEqual(['error:name', 'warning:name'])
  })

  it('reports invalid YAML and unknown fields', () => {
    expect(validateSkillMd('---\nname: [oops\n---\nBody')[0].message).toMatch(/not valid YAML/)
    expect(fields('---\nname: a\ndescription: b\nmodel: x\nhidden: true\n---\nBody')).toEqual(['warning:hidden'])
  })
})
