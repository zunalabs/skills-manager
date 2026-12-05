export type DiffLine = { type: 'same' | 'add' | 'del'; text: string }
export type FileChange = { path: string; status: 'added' | 'removed' | 'changed'; lines: DiffLine[] }

const MAX_CELLS = 4_000_000

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split(/\r?\n/)
  const b = after.split(/\r?\n/)
  if (a.length * b.length > MAX_CELLS) {
    return [...a.map((text) => ({ type: 'del' as const, text })), ...b.map((text) => ({ type: 'add' as const, text }))]
  }
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] })
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ type: 'del', text: a[i++] })
    } else {
      out.push({ type: 'add', text: b[j++] })
    }
  }
  while (i < a.length) out.push({ type: 'del', text: a[i++] })
  while (j < b.length) out.push({ type: 'add', text: b[j++] })
  return out
}

export function diffFileSets(before: Record<string, string>, after: Record<string, string>): FileChange[] {
  const paths = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()
  const changes: FileChange[] = []
  for (const path of paths) {
    const old = before[path]
    const next = after[path]
    if (old === next) continue
    if (old === undefined) changes.push({ path, status: 'added', lines: diffLines('', next).filter((l) => l.text !== '' || l.type !== 'del') })
    else if (next === undefined) changes.push({ path, status: 'removed', lines: diffLines(old, '').filter((l) => l.text !== '' || l.type !== 'add') })
    else changes.push({ path, status: 'changed', lines: diffLines(old, next) })
  }
  return changes
}
