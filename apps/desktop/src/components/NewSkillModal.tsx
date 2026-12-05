import { useEffect, useMemo, useState } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { FilePlus2, X } from 'lucide-react'
import { toast } from 'sonner'
import { ToolIcon } from './ToolIcon'
import { validateSkillMd } from '../lib/frontmatter'
import { buildSkillMd, SKILL_TEMPLATES, toSkillName, type SkillTemplate } from '../lib/newSkill'

interface NewSkillModalProps {
  existing: string[]
  onClose: () => void
  onCreated: (skillPath: string) => void
}

export default function NewSkillModal({ existing, onClose, onCreated }: NewSkillModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [template, setTemplate] = useState<SkillTemplate>('workflow')
  const [agents, setAgents] = useState<string[]>([])
  const [targets, setTargets] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    window.skillsAPI.listAgentPaths().then((paths) => {
      const names = Object.keys(paths)
      setAgents(names)
      if (names.includes('Claude Code')) setTargets(new Set(['Claude Code']))
    })
  }, [])

  const name = toSkillName(title)
  const content = buildSkillMd(name, description, template)
  const issues = useMemo(() => (name ? validateSkillMd(content, name) : []), [content, name])
  const errors = issues.filter((i) => i.level === 'error')
  const taken = name !== '' && existing.includes(name)

  const toggle = (agent: string) => {
    const next = new Set(targets)
    if (next.has(agent)) next.delete(agent)
    else next.add(agent)
    setTargets(next)
  }

  const create = async () => {
    setSaving(true)
    const res = await window.skillsAPI.createSkill(name, content, [...targets])
    setSaving(false)
    if (!res.ok) { toast.error(res.error ?? 'Could not create the skill'); return }
    if (res.skipped.length) toast(`Skipped ${res.skipped.join(', ')}: "${name}" already exists there`)
    if (!res.created.length) return
    toast.success(`Created ${name}`)
    onCreated(res.created[0])
  }

  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="app-overlay fixed inset-0 z-50" />
        <RadixDialog.Content className="app-dialog install-dialog packs-dialog fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 border p-5 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-1">
            <RadixDialog.Title className="font-heading text-sm text-zinc-100">New skill</RadixDialog.Title>
            <RadixDialog.Close asChild><button aria-label="Close" className="text-zinc-500 hover:text-zinc-200"><X size={15} /></button></RadixDialog.Close>
          </div>
          <RadixDialog.Description className="text-[11px] text-zinc-500 mb-4">
            Write a skill once and add it to every agent you use.
          </RadixDialog.Description>

          <div className="space-y-3">
            <div>
              <input className="packs-input" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Skill name" placeholder="Name, e.g. Review pull requests" autoFocus />
              {name && <p className="new-skill-hint">Folder: <code>{name}</code>{taken && <span className="new-skill-warn"> · already exists, it will be skipped where present</span>}</p>}
            </div>
            <textarea
              className="packs-input new-skill-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-label="When to use it"
              placeholder="When should the agent use this? e.g. Use when reviewing a pull request in this repo."
              rows={3}
            />
            <div>
              <p className="text-[11px] text-zinc-500 mb-1.5">Start from</p>
              <div className="flex flex-wrap gap-1.5">
                {SKILL_TEMPLATES.map((t) => (
                  <button key={t.id} className={`packs-chip ${template === t.id ? 'active' : ''}`} onClick={() => setTemplate(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500 mb-1.5">Add to</p>
              <div className="flex flex-wrap gap-1.5">
                {agents.map((agent) => (
                  <button key={agent} className={`packs-chip ${targets.has(agent) ? 'active' : ''}`} onClick={() => toggle(agent)}>
                    <ToolIcon tool={agent} size={11} />{agent}
                  </button>
                ))}
              </div>
            </div>
            {name && errors.length > 0 && (
              <ul className="new-skill-issues">
                {errors.map((issue) => <li key={issue.message}>{issue.message}</li>)}
              </ul>
            )}
            <div className="flex justify-end">
              <button className="packs-primary" disabled={!name || errors.length > 0 || targets.size === 0 || saving} onClick={create}>
                <FilePlus2 size={12} /> Create and edit
              </button>
            </div>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
