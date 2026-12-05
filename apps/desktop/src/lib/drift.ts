export interface SkillCopy {
  dirName: string
  tool: string
  path: string
  hash: string
}

export interface DriftGroup {
  dirName: string
  copies: SkillCopy[]
  variants: number
}

export function findDrift(copies: SkillCopy[]): DriftGroup[] {
  const byName = new Map<string, SkillCopy[]>()
  for (const copy of copies) {
    const list = byName.get(copy.dirName) ?? []
    list.push(copy)
    byName.set(copy.dirName, list)
  }
  const groups: DriftGroup[] = []
  for (const [dirName, list] of byName) {
    const variants = new Set(list.map((c) => c.hash)).size
    if (list.length > 1 && variants > 1) groups.push({ dirName, copies: list, variants })
  }
  return groups.sort((a, b) => a.dirName.localeCompare(b.dirName))
}
