import type { SafetyReport } from '../lib/safetyScan'
import type { FileChange } from '../lib/diff'
import type { DriftGroup } from '../lib/drift'

export type { SafetyReport, FileChange, DriftGroup }

export interface Skill {
  id: string
  name: string
  description: string
  domain: string
  version: string
  tags: string[]
  keywords: string[]
  path: string
  tool: string
  toolPath: string
  hasTemplates: boolean
  templateCount: number
  source?: string
}

export interface Collection {
  id: string
  name: string
  skillIds: string[]
}

export interface AppSettings {
  theme: 'dark' | 'light'
  compactSidebar: boolean
  fileWatcher: boolean
  sidebarWidth: 'sm' | 'md' | 'lg'
  confirmDelete: boolean
  showVersionBadge: boolean
}

export interface FeedbackPayload {
  category: 'bug' | 'idea' | 'general'
  rating?: number
  message: string
  email?: string
}

export interface ToolSummary {
  tool: string
  path: string
  exists: boolean
  skillCount: number
  skills: Skill[]
  project?: string
}

export interface UpdateStatus {
  tracked: boolean
  repo?: string
  hasUpdate?: boolean
  latestSha?: string
  error?: string
}

export interface PackSummary {
  ok: boolean
  canceled?: boolean
  error?: string
  name?: string
  skills?: { name: string; fileCount: number; safety: SafetyReport }[]
}

export interface DiscoveredSkill {
  dirName: string
  apiPath: string
  name: string
  description: string
}

export interface DiscoverResult {
  ok: boolean
  skillsBasePath: string
  skills: DiscoveredSkill[]
  error?: string
}

declare global {
  interface Window {
    skillsAPI: {
      platform: string
      architecture: string
      windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<boolean>
      editAction: (action: 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll') => Promise<void>
      trackTelemetry: (eventName: TelemetryEventName, properties?: Record<string, string | number | boolean>) => Promise<void>
      scanAll: () => Promise<ToolSummary[]>
      getReadme: (skillPath: string) => Promise<string>
      listTemplates: (skillPath: string) => Promise<string[]>
      readTemplate: (skillPath: string, templateName: string) => Promise<string>
      delete: (skillPath: string) => Promise<boolean>
      listAgentPaths: () => Promise<Record<string, string>>
      copyToAgent: (skillPath: string, targetAgent: string) => Promise<{ ok: boolean; error?: string }>
      discoverSkills: (repo: string) => Promise<DiscoverResult>
      installFromGitHub: (repo: string, targetAgent: string, skillsToInstall: { dirName: string; apiPath: string }[]) => Promise<{ ok: boolean; installed: string[]; error?: string }>
      onInstallProgress: (cb: (msg: string) => void) => () => void
      openInExplorer: (skillPath: string) => Promise<void>
      openExternal: (url: string) => Promise<void>
      submitFeedback: (feedback: FeedbackPayload) => Promise<{ ok: boolean; error?: string }>
      searchMarketplace: (query: string, page: number) => Promise<{ ok: boolean; data?: any; error?: string }>
      getGithubToken: () => Promise<string>
      setGithubToken: (token: string) => Promise<void>
      // Collections
      listCollections: () => Promise<Collection[]>
      createCollection: (name: string) => Promise<Collection>
      deleteCollection: (id: string) => Promise<void>
      addToCollection: (collectionId: string, skillId: string) => Promise<void>
      removeFromCollection: (collectionId: string, skillId: string) => Promise<void>
      // Safety, updates, drift, editing
      scanSkill: (skillPath: string) => Promise<SafetyReport>
      scanRemote: (repo: string, apiPath: string) => Promise<{ ok: boolean; report?: SafetyReport; error?: string }>
      checkUpdate: (skillPath: string) => Promise<UpdateStatus>
      previewUpdate: (skillPath: string) => Promise<{ ok: boolean; changes?: FileChange[]; safety?: SafetyReport; error?: string }>
      applyUpdate: (skillPath: string) => Promise<{ ok: boolean; error?: string }>
      getDrift: () => Promise<DriftGroup[]>
      compareSkills: (fromPath: string, toPath: string) => Promise<FileChange[]>
      syncSkill: (sourcePath: string, targetPaths: string[]) => Promise<{ ok: boolean; synced: string[] }>
      readSkillMd: (skillPath: string) => Promise<string>
      createSkill: (dirName: string, content: string, agents: string[]) => Promise<{ ok: boolean; error?: string; created: string[]; skipped: string[] }>
      writeSkillMd: (skillPath: string, content: string) => Promise<{ ok: boolean; error?: string }>
      // Projects
      listProjects: () => Promise<string[]>
      addProject: () => Promise<string[]>
      removeProject: (project: string) => Promise<string[]>
      // Packs
      exportPack: (skillPaths: string[], name: string, format: 'file' | 'folder') => Promise<{ ok: boolean; canceled?: boolean; path?: string; skipped?: string[] }>
      openPack: () => Promise<PackSummary>
      installPack: (skillNames: string[], targets: string[]) => Promise<{ ok: boolean; installed: string[]; skipped?: string[]; error?: string }>
      // File watching
      onSkillsChanged: (cb: () => void) => () => void
    }
  }
}

export type TelemetryEventName =
  | 'app_opened'
  | 'scan_completed'
  | 'install_completed'
  | 'copy_completed'
  | 'discover_opened'
  | 'feedback_submitted'
