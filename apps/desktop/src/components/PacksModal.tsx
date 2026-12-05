import { useEffect, useMemo, useState } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { FileDown, FolderDown, PackageOpen, X } from 'lucide-react'
import { toast } from 'sonner'
import type { PackSummary, Skill } from '../types'
import { ToolIcon } from './ToolIcon'
import { SafetyBadge } from './SafetyReportView'

interface PacksModalProps {
  skills: Skill[]
  onClose: () => void
  onInstalled: () => void
}

export default function PacksModal({ skills, onClose, onInstalled }: PacksModalProps) {
  const [tab, setTab] = useState<'export' | 'import'>('export')
  const [name, setName] = useState('My skills')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pack, setPack] = useState<PackSummary | null>(null)
  const [packSkills, setPackSkills] = useState<Set<string>>(new Set())
  const [agents, setAgents] = useState<string[]>([])
  const [targets, setTargets] = useState<Set<string>>(new Set())

  useEffect(() => { window.skillsAPI.listAgentPaths().then((p) => setAgents(Object.keys(p))) }, [])

  const unique = useMemo(() => {
    const byFolder = new Map<string, Skill>()
    for (const skill of skills) {
      const folder = skill.path.split(/[\\/]/).pop() ?? skill.name
      if (!byFolder.has(folder)) byFolder.set(folder, skill)
    }
    return [...byFolder.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [skills])

  const toggle = (set: Set<string>, value: string) => {
    const next = new Set(set)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  }

  const exportPack = async (format: 'file' | 'folder') => {
    const paths = unique.filter((s) => selected.has(s.id)).map((s) => s.path)
    const res = await window.skillsAPI.exportPack(paths, name.trim() || 'My skills', format)
    if (!res.ok) return
    toast.success(format === 'file' ? 'Saved skill pack' : 'Exported skills. Push the folder to GitHub to share it.')
    if (res.skipped?.length) toast(`Skipped ${res.skipped.join(', ')}: already in that folder`)
  }

  const openPack = async () => {
    const res = await window.skillsAPI.openPack()
    if (res.canceled) return
    if (!res.ok) { toast.error(res.error ?? 'Could not open the pack'); return }
    setPack(res)
    setPackSkills(new Set(res.skills?.map((s) => s.name)))
  }

  const installPack = async () => {
    const res = await window.skillsAPI.installPack([...packSkills], [...targets])
    if (!res.ok) { toast.error(res.error ?? 'Install failed'); return }
    if (res.installed.length) toast.success(`Installed ${res.installed.length} skill${res.installed.length === 1 ? '' : 's'}`)
    if (res.skipped?.length) toast(`Skipped ${res.skipped.length} that already exist`)
    onInstalled()
    onClose()
  }

  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="app-overlay fixed inset-0 z-50" />
        <RadixDialog.Content className="app-dialog install-dialog packs-dialog fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 border p-5">
          <div className="flex items-center justify-between mb-1">
            <RadixDialog.Title className="font-heading text-sm text-zinc-100">Skill packs</RadixDialog.Title>
            <RadixDialog.Close asChild><button aria-label="Close" className="text-zinc-500 hover:text-zinc-200"><X size={15} /></button></RadixDialog.Close>
          </div>
          <RadixDialog.Description className="text-[11px] text-zinc-500 mb-4">
            Share a set of skills so your team gets the same setup.
          </RadixDialog.Description>

          <div className="packs-tabs">
            <button className={tab === 'export' ? 'active' : ''} onClick={() => setTab('export')}>Share</button>
            <button className={tab === 'import' ? 'active' : ''} onClick={() => setTab('import')}>Install</button>
          </div>

          {tab === 'export' && (
            <div className="space-y-3">
              <input className="packs-input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Pack name" placeholder="Pack name" />
              <div className="packs-list">
                {unique.map((skill) => (
                  <label key={skill.id} className="packs-row">
                    <input type="checkbox" checked={selected.has(skill.id)} onChange={() => setSelected(toggle(selected, skill.id))} />
                    <ToolIcon tool={skill.tool} size={12} />
                    <span>{skill.name}</span>
                  </label>
                ))}
              </div>
              <div className="flex gap-2 justify-end">
                <button className="packs-secondary" disabled={selected.size === 0} onClick={() => exportPack('folder')}><FolderDown size={12} /> Export as folder</button>
                <button className="packs-primary" disabled={selected.size === 0} onClick={() => exportPack('file')}><FileDown size={12} /> Save .smpack file</button>
              </div>
            </div>
          )}

          {tab === 'import' && (
            <div className="space-y-3">
              {!pack ? (
                <button className="packs-primary w-full justify-center" onClick={openPack}><PackageOpen size={12} /> Open a .smpack file</button>
              ) : (
                <>
                  <p className="text-xs text-zinc-200">{pack.name}</p>
                  <div className="packs-list">
                    {pack.skills?.map((skill) => (
                      <label key={skill.name} className="packs-row">
                        <input type="checkbox" checked={packSkills.has(skill.name)} onChange={() => setPackSkills(toggle(packSkills, skill.name))} />
                        <span>{skill.name}</span>
                        <SafetyBadge report={skill.safety} />
                      </label>
                    ))}
                  </div>
                  <p className="text-[11px] text-zinc-500">Install into</p>
                  <div className="flex flex-wrap gap-1.5">
                    {agents.map((agent) => (
                      <button key={agent} className={`packs-chip ${targets.has(agent) ? 'active' : ''}`} onClick={() => setTargets(toggle(targets, agent))}>
                        <ToolIcon tool={agent} size={11} />{agent}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button className="packs-primary" disabled={packSkills.size === 0 || targets.size === 0} onClick={installPack}>Install</button>
                  </div>
                </>
              )}
              <p className="text-[11px] text-zinc-600">Got a GitHub repo instead? Use Add skill and paste the repo.</p>
            </div>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
