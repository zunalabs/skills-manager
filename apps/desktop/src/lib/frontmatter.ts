import yaml from 'js-yaml'

export type IssueLevel = 'error' | 'warning'

export interface SkillIssue {
  level: IssueLevel
  field?: string
  message: string
}

const KNOWN_FIELDS = new Set([
  'name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools',
  'version', 'domain', 'tags', 'keywords', 'author',
  // Claude Code extensions
  'argument-hint', 'disable-model-invocation', 'user-invocable', 'model', 'context', 'agent', 'hooks',
])

export const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function splitFrontmatter(content: string): { raw: string; body: string } | null {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/)
  if (!match) return null
  return { raw: match[1], body: content.slice(match[0].length) }
}

export function validateSkillMd(content: string, dirName?: string): SkillIssue[] {
  const parts = splitFrontmatter(content)
  if (!parts) {
    return [{ level: 'error', message: 'SKILL.md must start with a --- frontmatter block' }]
  }

  let data: unknown
  try {
    data = yaml.load(parts.raw)
  } catch (err) {
    const reason = err instanceof Error ? err.message.split('\n')[0] : 'invalid YAML'
    return [{ level: 'error', message: `Frontmatter is not valid YAML: ${reason}` }]
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [{ level: 'error', message: 'Frontmatter must be a list of key: value fields' }]
  }

  const meta = data as Record<string, unknown>
  const issues: SkillIssue[] = []
  const name = meta.name
  const description = meta.description

  if (typeof name !== 'string' || name.trim() === '') {
    issues.push({ level: 'error', field: 'name', message: 'name is required' })
  } else {
    if (name.length > 64) issues.push({ level: 'error', field: 'name', message: 'name must be 64 characters or fewer' })
    if (!NAME_PATTERN.test(name)) {
      issues.push({ level: 'error', field: 'name', message: 'name may only use lowercase letters, numbers and single hyphens' })
    }
    if (dirName && name !== dirName) {
      issues.push({ level: 'warning', field: 'name', message: `name should match the folder name "${dirName}"` })
    }
  }

  if (typeof description !== 'string' || description.trim() === '') {
    issues.push({ level: 'error', field: 'description', message: 'description is required so agents know when to use the skill' })
  } else {
    if (description.length > 1024) {
      issues.push({ level: 'error', field: 'description', message: 'description must be 1024 characters or fewer' })
    }
    if (/<[a-z/][^>]*>/i.test(description)) {
      issues.push({ level: 'warning', field: 'description', message: 'description should not contain XML or HTML tags' })
    }
  }

  if (meta.compatibility !== undefined && (typeof meta.compatibility !== 'string' || meta.compatibility.length > 500)) {
    issues.push({ level: 'error', field: 'compatibility', message: 'compatibility must be text of 500 characters or fewer' })
  }
  if (meta.metadata !== undefined && (typeof meta.metadata !== 'object' || meta.metadata === null || Array.isArray(meta.metadata))) {
    issues.push({ level: 'error', field: 'metadata', message: 'metadata must be a map of key: value pairs' })
  }
  if (meta['allowed-tools'] !== undefined && typeof meta['allowed-tools'] !== 'string' && !Array.isArray(meta['allowed-tools'])) {
    issues.push({ level: 'error', field: 'allowed-tools', message: 'allowed-tools must be text or a list' })
  }

  for (const key of Object.keys(meta)) {
    if (!KNOWN_FIELDS.has(key)) {
      issues.push({ level: 'warning', field: key, message: `"${key}" is not a standard field; most agents will ignore it` })
    }
  }

  if (parts.body.trim() === '') {
    issues.push({ level: 'warning', message: 'The skill has no instructions below the frontmatter' })
  } else if (parts.body.split('\n').length > 500) {
    issues.push({ level: 'warning', message: 'Instructions are over 500 lines; move details into separate files' })
  }

  return issues
}
