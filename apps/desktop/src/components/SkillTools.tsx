import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowDownToLine, GitCompare, RefreshCw, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { DriftGroup, FileChange, SafetyReport, Skill, UpdateStatus } from '../types'
import { validateSkillMd } from '../lib/frontmatter'
import DiffView from './DiffView'
import SafetyReportView from './SafetyReportView'

const folderName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p

export function UpdateBanner({ skill }: { skill: Skill }) {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [preview, setPreview] = useState<{ changes: FileChange[]; safety: SafetyReport } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setStatus(null)
    setPreview(null)
    if (!skill.source) return
    let active = true
    window.skillsAPI.checkUpdate(skill.path).then((s) => active && setStatus(s)).catch(() => {})
    return () => { active = false }
  }, [skill.path, skill.source])

  if (!status?.hasUpdate) return null

  const loadPreview = async () => {
    setBusy(true)
    const res = await window.skillsAPI.previewUpdate(skill.path)
    setBusy(false)
    if (res.ok && res.changes && res.safety) setPreview({ changes: res.changes, safety: res.safety })
    else toast.error(res.error ?? 'Could not load the update')
  }

  const apply = async () => {
    setBusy(true)
    const res = await window.skillsAPI.applyUpdate(skill.path)
    setBusy(false)
    if (res.ok) {
      toast.success(`Updated ${skill.name}`)
      setStatus({ ...status, hasUpdate: false })
      setPreview(null)
    } else toast.error(res.error ?? 'Update failed')
  }

  return (
    <div className="skill-banner skill-banner-update">
      <div className="flex items-center gap-2">
        <ArrowDownToLine size={13} />
        <span className="flex-1">A newer version is available on <strong>{status.repo}</strong>.</span>
        {!preview && <button disabled={busy} onClick={loadPreview}>{busy ? 'Loading…' : 'Review changes'}</button>}
        {preview && <button disabled={busy} onClick={apply}>{busy ? 'Updating…' : 'Update'}</button>}
      </div>
      {preview && (
        <div className="mt-3 space-y-3 max-h-80 overflow-y-auto">
          <SafetyReportView report={preview.safety} limit={5} />
          <DiffView changes={preview.changes} />
        </div>
      )}
    </div>
  )
}

export function DriftBanner({ skill, group }: { skill: Skill; group?: DriftGroup }) {
  const [compareWith, setCompareWith] = useState<string | null>(null)
  const [changes, setChanges] = useState<FileChange[] | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { setCompareWith(null); setChanges(null) }, [skill.path])

  if (!group) return null
  const others = group.copies.filter((c) => c.path !== skill.path)
  const self = group.copies.find((c) => c.path === skill.path)
  const differing = others.filter((c) => c.hash !== self?.hash)
  if (differing.length === 0) return null

  const compare = async (otherPath: string) => {
    setCompareWith(otherPath)
    setChanges(await window.skillsAPI.compareSkills(otherPath, skill.path))
  }

  const sync = async () => {
    setBusy(true)
    const res = await window.skillsAPI.syncSkill(skill.path, differing.map((c) => c.path))
    setBusy(false)
    toast.success(`Synced ${res.synced.length} cop${res.synced.length === 1 ? 'y' : 'ies'} to match ${skill.tool}`)
  }

  return (
    <div className="skill-banner skill-banner-drift">
      <div className="flex items-center gap-2 flex-wrap">
        <GitCompare size={13} />
        <span className="flex-1">This skill is different in {differing.map((c) => c.tool).join(', ')}.</span>
        {differing.map((c) => (
          <button key={c.path} className={compareWith === c.path ? 'active' : ''} onClick={() => compare(c.path)}>
            Compare with {c.tool}
          </button>
        ))}
        <button disabled={busy} onClick={sync}><RefreshCw size={11} /> Make all match this copy</button>
      </div>
      {changes && (
        <div className="mt-3 max-h-80 overflow-y-auto">
          <p className="text-[11px] text-zinc-500 mb-2">Changes from the {group.copies.find((c) => c.path === compareWith)?.tool} copy to this one:</p>
          <DiffView changes={changes} />
        </div>
      )}
    </div>
  )
}

export function SafetyTab({ skill }: { skill: Skill }) {
  const [report, setReport] = useState<SafetyReport | null>(null)
  useEffect(() => {
    setReport(null)
    window.skillsAPI.scanSkill(skill.path).then(setReport).catch(() => toast.error('Safety scan failed'))
  }, [skill.path])

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      {report ? <SafetyReportView report={report} /> : <p className="text-xs text-zinc-500">Scanning…</p>}
      <p className="text-[11px] text-zinc-600 mt-4">
        The scan looks for downloaded scripts, network calls, file writes, credential reads and hidden characters. It can miss things, so read scripts before you run them.
      </p>
    </div>
  )
}

export function EditTab({ skill }: { skill: Skill }) {
  const [original, setOriginal] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    window.skillsAPI.readSkillMd(skill.path).then((text) => { setOriginal(text); setContent(text) })
  }, [skill.path])

  const issues = useMemo(() => validateSkillMd(content, folderName(skill.path)), [content, skill.path])
  const errors = issues.filter((i) => i.level === 'error').length
  const dirty = content !== original

  const save = async () => {
    setSaving(true)
    const res = await window.skillsAPI.writeSkillMd(skill.path, content)
    setSaving(false)
    if (res.ok) {
      setOriginal(content)
      toast.success('Saved SKILL.md')
    } else toast.error(res.error ?? 'Save failed')
  }

  return (
    <div className="skill-editor flex flex-col h-full">
      <textarea
        aria-label="SKILL.md"
        spellCheck={false}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (dirty) void save() }
        }}
      />
      <div className="skill-editor-footer">
        <div className="flex-1 min-w-0 space-y-1">
          {issues.length === 0 ? (
            <p className="text-[11px] text-emerald-400">Frontmatter is valid for Claude Code, Cursor, Codex and other agents that use the Agent Skills format.</p>
          ) : (
            issues.map((issue, i) => (
              <p key={i} className={`flex items-center gap-1.5 text-[11px] ${issue.level === 'error' ? 'text-red-400' : 'text-amber-400'}`}>
                <AlertTriangle size={11} />{issue.message}
              </p>
            ))
          )}
        </div>
        <button disabled={!dirty || saving} onClick={save} title={errors ? 'Agents may skip a skill with errors' : 'Save (Ctrl+S)'}>
          <Save size={12} />{saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}
