import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import type { SafetyReport } from '../types'

const VERDICT = {
  clean: { label: 'No risky patterns found', className: 'safety-clean', Icon: ShieldCheck },
  review: { label: 'Review before trusting', className: 'safety-review', Icon: ShieldQuestion },
  risky: { label: 'Risky patterns found', className: 'safety-risky', Icon: ShieldAlert },
} as const

export function SafetyBadge({ report }: { report: SafetyReport }) {
  const { label, className, Icon } = VERDICT[report.verdict]
  return (
    <span className={`safety-badge ${className}`}>
      <Icon size={12} />
      {label}
    </span>
  )
}

export default function SafetyReportView({ report, limit }: { report: SafetyReport; limit?: number }) {
  const findings = limit ? report.findings.slice(0, limit) : report.findings
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <SafetyBadge report={report} />
        <span className="text-[11px] text-zinc-500">{report.scannedFiles} file{report.scannedFiles === 1 ? '' : 's'} scanned</span>
      </div>
      {findings.length > 0 && (
        <ul className="space-y-1.5">
          {findings.map((f, i) => (
            <li key={`${f.file}:${f.line}:${f.rule}:${i}`} className="safety-finding">
              <div className="flex items-center gap-2 text-[11px]">
                <span className={`safety-dot safety-${f.severity}`} />
                <span className="text-zinc-200">{f.message}</span>
                <span className="text-zinc-500 font-mono truncate">{f.file}{f.line ? `:${f.line}` : ''}</span>
              </div>
              {f.snippet && <code className="safety-snippet">{f.snippet}</code>}
            </li>
          ))}
          {limit && report.findings.length > limit && (
            <li className="text-[11px] text-zinc-500">+{report.findings.length - limit} more</li>
          )}
        </ul>
      )}
    </div>
  )
}
