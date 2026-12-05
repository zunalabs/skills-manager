export const PACK_FORMAT = 'skills-manager-pack'
export const PACK_EXTENSION = 'smpack'

export interface PackFile {
  path: string
  /** base64-encoded file contents */
  data: string
}

export interface PackSkill {
  name: string
  files: PackFile[]
}

export interface SkillPack {
  format: typeof PACK_FORMAT
  version: 1
  name: string
  createdAt: string
  skills: PackSkill[]
}

export function isSafeRelativePath(p: string): boolean {
  if (!p || p.startsWith('/') || p.startsWith('\\') || /^[a-zA-Z]:/.test(p)) return false
  return p.split(/[\\/]/).every((part) => part !== '..' && part !== '')
}

export function isSafeSkillName(name: string): boolean {
  return isSafeRelativePath(name) && !/[\\/]/.test(name) && name !== '.'
}

export function parsePack(text: string): SkillPack {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file is not a skill pack')
  }
  const pack = data as Partial<SkillPack>
  if (pack?.format !== PACK_FORMAT || pack.version !== 1 || !Array.isArray(pack.skills)) {
    throw new Error('This file is not a skill pack')
  }
  for (const skill of pack.skills) {
    if (typeof skill?.name !== 'string' || !isSafeSkillName(skill.name) || !Array.isArray(skill.files)) {
      throw new Error('The pack contains an invalid skill')
    }
    if (!skill.files.some((f) => f?.path === 'SKILL.md')) throw new Error(`"${skill.name}" has no SKILL.md`)
    for (const file of skill.files) {
      if (typeof file?.path !== 'string' || typeof file.data !== 'string' || !isSafeRelativePath(file.path)) {
        throw new Error(`"${skill.name}" contains an unsafe file path`)
      }
    }
  }
  return { format: PACK_FORMAT, version: 1, name: String(pack.name ?? 'Skill pack'), createdAt: String(pack.createdAt ?? ''), skills: pack.skills }
}
