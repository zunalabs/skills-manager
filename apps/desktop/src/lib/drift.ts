export interface SkillCopy {
  dirName: string
  tool: string
  path: string
  hash: string
  // Copies only drift from copies in the same scope (global, or one project).
  scope?: string
}

export interface DriftGroup {
  dirName: string
  copies: SkillCopy[]
  variants: number
}

export function findDrift(copies: SkillCopy[]): DriftGroup[] {
  const byName = new Map<string, SkillCopy[]>()
  for (const copy of copies) {
    const key = `${copy.scope ?? ''}\0${copy.dirName}`
    const list = byName.get(key) ?? []
    list.push(copy)
    byName.set(key, list)
  }
  const groups: DriftGroup[] = []
  for (const list of byName.values()) {
    const variants = new Set(list.map((c) => c.hash)).size
    if (list.length > 1 && variants > 1) groups.push({ dirName: list[0].dirName, copies: list, variants })
  }
  return groups.sort((a, b) => a.dirName.localeCompare(b.dirName))
}
