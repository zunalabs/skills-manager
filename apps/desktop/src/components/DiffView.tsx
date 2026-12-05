import type { FileChange } from '../types'

const STATUS_LABEL: Record<FileChange['status'], string> = { added: 'new file', removed: 'deleted', changed: 'changed' }
const CONTEXT = 2

function visibleLines(change: FileChange) {
  const keep = change.lines.map((line, i) =>
    line.type !== 'same' ||
    change.lines.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some((l) => l.type !== 'same'),
  )
  return change.lines.map((line, i) => ({ line, keep: keep[i], gap: keep[i] && i > 0 && !keep[i - 1] }))
}

export default function DiffView({ changes }: { changes: FileChange[] }) {
  if (changes.length === 0) return <p className="text-xs text-zinc-500">No file changes.</p>
  return (
    <div className="space-y-3">
      {changes.map((change) => (
        <div key={change.path} className="diff-file rounded-lg border border-zinc-800 overflow-hidden">
          <div className="flex items-center justify-between bg-zinc-900 border-b border-zinc-800 px-3 py-1.5 text-[11px]">
            <span className="text-zinc-300 font-mono truncate">{change.path}</span>
            <span className="text-zinc-500">{STATUS_LABEL[change.status]}</span>
          </div>
          <pre className="diff-body !m-0 !border-0 !rounded-none text-[11px] leading-relaxed">
            {visibleLines(change).filter((v) => v.keep).map(({ line, gap }, i) => (
              <div key={i}>
                {gap && <div className="diff-gap">⋯</div>}
                <div className={`diff-line diff-${line.type}`}>
                  <span className="diff-sign">{line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '}</span>
                  {line.text || ' '}
                </div>
              </div>
            ))}
          </pre>
        </div>
      ))}
    </div>
  )
}
