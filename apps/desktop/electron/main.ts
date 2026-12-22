import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { spawnSync } from 'child_process'
import { autoUpdater } from 'electron-updater'
import path from 'path'
import fs from 'fs'
import os from 'os'
import yaml from 'js-yaml'
import https from 'https'
import chokidar, { type FSWatcher } from 'chokidar'
import crypto from 'crypto'
import { initialize as initializeAptabase, trackEvent as trackAptabaseEvent } from '@aptabase/electron/main'
import { sanitizeTelemetryEvent } from '../src/lib/telemetryPolicy'
import { scanFiles, verdictFor, type SafetyReport } from '../src/lib/safetyScan'
import { diffFileSets } from '../src/lib/diff'
import { findDrift } from '../src/lib/drift'
import { NAME_PATTERN } from '../src/lib/frontmatter'
import { PACK_FORMAT, PACK_EXTENSION, parsePack, type SkillPack } from '../src/lib/skillPack'

const APTABASE_APP_KEY = 'A-US-2773624305'
if (process.env.NODE_ENV !== 'test') void initializeAptabase(APTABASE_APP_KEY)

function sendTelemetry(eventName: string, properties: Record<string, unknown> = {}) {
  const safeEvent = sanitizeTelemetryEvent(eventName, properties)
  if (safeEvent) void trackAptabaseEvent(safeEvent.eventName, safeEvent.properties)
}

const home = os.homedir()

// XDG config home (defaults to ~/.config)
const configHome = process.env.XDG_CONFIG_HOME || path.join(home, '.config')

// ── App config (GitHub token, etc.) ──────────────────────────────────────────
function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json')
}

function readConfig(): Record<string, string> {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf-8')
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function writeConfig(data: Record<string, string>) {
  try {
    fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true })
    fs.writeFileSync(getConfigPath(), JSON.stringify(data, null, 2))
  } catch { /* ignore */ }
}

function getGithubToken(): string {
  return process.env.GITHUB_TOKEN || readConfig().githubToken || ''
}

// Primary install paths. Legacy locations are scanned below so upgrades do not
// hide skills users already have on disk.
const TOOL_PATHS: Record<string, string> = {
  'Claude Code': path.join(home, '.claude', 'skills'),
  'Cursor': path.join(home, '.cursor', 'skills'),
  'Gemini CLI': path.join(home, '.gemini', 'skills'),
  'Antigravity CLI': path.join(home, '.gemini', 'antigravity-cli', 'skills'),
  'Windsurf': path.join(home, '.codeium', 'windsurf', 'skills'),
  'Devin Desktop': path.join(configHome, 'devin', 'skills'),
  'OpenCode': path.join(configHome, 'opencode', 'skills'),
  'Goose': path.join(configHome, 'goose', 'skills'),
  'Codex': path.join(home, '.agents', 'skills'),
  'GitHub Copilot': path.join(home, '.copilot', 'skills'),
  'Kilo Code': path.join(home, '.kilo', 'skills'),
  'Trae': path.join(home, '.trae', 'skills'),
  'Rovo CLI': path.join(home, '.rovo', 'skills'),
}

const TOOL_LEGACY_PATHS: Record<string, string[]> = {
  'Antigravity CLI': [
    path.join(home, '.gemini', 'config', 'skills'),
    path.join(home, '.gemini', 'antigravity', 'skills'),
  ],
  Codex: [path.join(home, '.codex', 'skills')],
  'Kilo Code': [path.join(home, '.kilocode', 'skills')],
}

function getToolPaths(toolName: string): string[] {
  return [TOOL_PATHS[toolName], ...(TOOL_LEGACY_PATHS[toolName] ?? [])].filter(Boolean)
}

interface SkillMeta {
  name?: string
  description?: string
  domain?: string
  version?: string
  tags?: string[]
  triggers?: {
    keywords?: { primary?: string[]; secondary?: string[] }
  }
}

interface Skill {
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

interface ToolSummary {
  tool: string
  path: string
  exists: boolean
  skillCount: number
  skills: Skill[]
  project?: string
}

function parseSkillMeta(skillDir: string): SkillMeta {
  const skillFile = path.join(skillDir, 'SKILL.md')
  if (!fs.existsSync(skillFile)) return {}

  try {
    const content = fs.readFileSync(skillFile, 'utf-8')
    // Extract YAML front matter between --- delimiters
    const match = content.match(/^---\n([\s\S]*?)\n---/)
    if (!match) return {}
    return (yaml.load(match[1]) as SkillMeta) || {}
  } catch {
    return {}
  }
}

function getDisabledPath(toolPath: string): string {
  return toolPath + '_disabled'
}

function readSkillDir(toolName: string, toolPath: string, skillDirName: string): Skill {
  const skillPath = path.join(toolPath, skillDirName)
  const meta = parseSkillMeta(skillPath)

  const templatesDir = path.join(skillPath, 'templates')
  const hasTemplates = fs.existsSync(templatesDir)
  let templateCount = 0
  if (hasTemplates) {
    try {
      templateCount = fs.readdirSync(templatesDir).length
    } catch {
      templateCount = 0
    }
  }

  const displayName = skillDirName.startsWith('.') ? skillDirName.slice(1) : skillDirName

  return {
    id: `${toolName}::${skillDirName}`,
    name: meta.name || displayName,
    description: meta.description || '',
    domain: meta.domain || '',
    version: meta.version || '',
    tags: meta.tags || [],
    keywords: [
      ...(meta.triggers?.keywords?.primary || []),
      ...(meta.triggers?.keywords?.secondary || []),
    ],
    path: skillPath,
    tool: toolName,
    toolPath,
    hasTemplates,
    templateCount,
    source: readOrigin(skillPath)?.repo,
  }
}

function scanDir(toolName: string, toolPath: string): Skill[] {
  if (!fs.existsSync(toolPath)) return []
  try {
    const entries = fs.readdirSync(toolPath).filter((entry) => {
      const full = path.join(toolPath, entry)
      try {
        const stats = fs.statSync(full)
        return stats.isDirectory() && !entry.startsWith('.')
      } catch {
        return false
      }
    })
    return entries.map((dir) => readSkillDir(toolName, toolPath, dir))
  } catch {
    return []
  }
}

function scanAllTools(): ToolSummary[] {
  return [...scanGlobalTools(), ...scanProjectTools()]
}

function scanProjectTools(): ToolSummary[] {
  return Object.entries(projectTargets())
    .filter(([, dir]) => fs.existsSync(dir))
    .map(([toolName, dir]) => {
      const skills = scanDir(toolName, dir)
      return { tool: toolName, path: dir, exists: true, skillCount: skills.length, skills, project: path.resolve(dir, '..', '..') }
    })
}

function scanGlobalTools(): ToolSummary[] {
  return Object.entries(TOOL_PATHS).map(([toolName, toolPath]) => {
    const toolPaths = getToolPaths(toolName)
    let exists = toolPaths.some((candidate) => fs.existsSync(candidate))
    const discovered = new Map<string, Skill>()

    for (const sourcePath of toolPaths) {
      const sourceExists = fs.existsSync(sourcePath)
      const disabledPath = getDisabledPath(sourcePath)

      // Restore skills hidden by older Skills Manager releases. The current
      // product treats every discovered skill as available.
      if (sourceExists) {
        try {
          for (const item of fs.readdirSync(sourcePath)) {
            const oldPath = path.join(sourcePath, item)
            if (item.startsWith('.') && fs.existsSync(path.join(oldPath, 'SKILL.md'))) {
              const restoredPath = path.join(sourcePath, item.slice(1))
              if (!fs.existsSync(restoredPath)) fs.renameSync(oldPath, restoredPath)
            }
          }
        } catch (err) {
          console.error(`Skill migration error for ${toolName}:`, err)
        }
      }

      if (fs.existsSync(disabledPath)) {
        try {
          if (!fs.existsSync(sourcePath)) fs.mkdirSync(sourcePath, { recursive: true })
          for (const item of fs.readdirSync(disabledPath)) {
            const oldPath = path.join(disabledPath, item)
            const restoredPath = path.join(sourcePath, item)
            if (fs.existsSync(path.join(oldPath, 'SKILL.md')) && !fs.existsSync(restoredPath)) {
              fs.renameSync(oldPath, restoredPath)
            }
          }
        } catch (err) {
          console.error(`Could not restore disabled skills for ${toolName}:`, err)
        }
      }

      for (const skill of scanDir(toolName, sourcePath)) {
        const key = skill.name.toLowerCase()
        if (!discovered.has(key)) discovered.set(key, skill)
      }
    }

    exists = toolPaths.some((candidate) => fs.existsSync(candidate))
    const allSkills = [...discovered.values()]

    return { 
      tool: toolName, 
      path: toolPath, 
      exists, 
      skillCount: allSkills.length, 
      skills: allSkills 
    }
  })
}

function readSkillReadme(skillPath: string): string {
  const files = ['README.md', 'SKILL.md']
  for (const f of files) {
    const fp = path.join(skillPath, f)
    if (fs.existsSync(fp)) {
      try {
        return fs.readFileSync(fp, 'utf-8')
      } catch {
        return ''
      }
    }
  }
  return ''
}

function listTemplates(skillPath: string): string[] {
  const templatesDir = path.join(skillPath, 'templates')
  if (!fs.existsSync(templatesDir)) return []
  try {
    return fs.readdirSync(templatesDir)
  } catch {
    return []
  }
}

function readTemplate(skillPath: string, templateName: string): string {
  const templateFile = path.join(skillPath, 'templates', templateName)
  if (!fs.existsSync(templateFile)) return ''
  try {
    return fs.readFileSync(templateFile, 'utf-8')
  } catch {
    return ''
  }
}

async function deleteSkill(skillPath: string, retries = 5, delay = 200): Promise<boolean> {
  for (let i = 0; i <= retries; i++) {
    try {
      fs.rmSync(skillPath, { recursive: true, force: true })
      return true
    } catch (err: any) {
      const isLockError = err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES'
      if (isLockError && i < retries && process.platform === 'win32') {
        await new Promise((resolve) => setTimeout(resolve, delay * Math.pow(2, i)))
        continue
      }
      return false
    }
  }
  return false
}

let win: BrowserWindow | null = null

// macOS only installs updates that carry a Developer ID signature, so builds
// without one skip the updater and users download new versions from the site.
function isAdHocSignedMacApp(): boolean {
  if (process.platform !== 'darwin') return false
  const bundlePath = path.resolve(app.getPath('exe'), '../../..')
  const result = spawnSync('codesign', ['-dv', bundlePath], { encoding: 'utf8' })
  return result.status !== 0 || /Signature=adhoc/.test(result.stderr ?? '')
}

function createWindow() {
  const iconPath = path.join(__dirname, '../build/icon.png')
  const isMac = process.platform === 'darwin'
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f1117',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: isMac ? { x: 13, y: 12 } : undefined,
    frame: isMac,
    show: false,
  })

  Menu.setApplicationMenu(null)

  win.once('ready-to-show', () => win?.show())

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// IPC handlers
ipcMain.handle('window:control', (event, action: 'minimize' | 'maximize' | 'close') => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window) return false
  if (action === 'minimize') window.minimize()
  if (action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize()
  if (action === 'close') window.close()
  return window.isMaximized()
})

ipcMain.handle('window:edit', (event, action: 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll') => {
  const contents = event.sender
  if (action === 'undo') contents.undo()
  if (action === 'redo') contents.redo()
  if (action === 'cut') contents.cut()
  if (action === 'copy') contents.copy()
  if (action === 'paste') contents.paste()
  if (action === 'selectAll') contents.selectAll()
})

ipcMain.handle('telemetry:track', (_event, eventName: string, properties?: Record<string, unknown>) => {
  sendTelemetry(eventName, properties)
})

ipcMain.handle('skills:scanAll', () => scanAllTools())

ipcMain.handle('skills:getReadme', (_e, skillPath: string) => readSkillReadme(skillPath))

ipcMain.handle('skills:listTemplates', (_e, skillPath: string) => listTemplates(skillPath))

ipcMain.handle('skills:readTemplate', (_e, skillPath: string, templateName: string) =>
  readTemplate(skillPath, templateName)
)


// Returns the full TOOL_PATHS map so the renderer can display agent options
function listAgentPaths(): Record<string, string> {
  return allTargets()
}

// Copy a skill directory into another agent's skills folder
function copySkillToAgent(skillPath: string, targetAgent: string): { ok: boolean; error?: string } {
  const targetBase = allTargets()[targetAgent]
  if (!targetBase) return { ok: false, error: `Unknown agent: ${targetAgent}` }

  const skillName = path.basename(skillPath)
  const dest = path.join(targetBase, skillName)

  try {
    if (fs.existsSync(dest)) return { ok: false, error: 'Skill already exists in that agent' }
    fs.mkdirSync(targetBase, { recursive: true })
    fs.cpSync(skillPath, dest, { recursive: true })
    return { ok: true }
  } catch (e: unknown) {
    return { ok: false, error: String(e) }
  }
}

// Shared HTTP helper for GitHub API calls
function httpsGet(url: string, cb: (data: string) => void, errCb: (e: string) => void) {
  const token = getGithubToken()
  const headers: Record<string, string> = {
    'User-Agent': 'skills-manager',
    'Accept': 'application/vnd.github.v3+json',
  }
  if (token) headers['Authorization'] = `Bearer ${token}`
  https.get(url, { headers }, (res) => {
    if (res.statusCode === 302 || res.statusCode === 301) {
      httpsGet(res.headers.location!, cb, errCb)
      return
    }
    let data = ''
    res.on('data', (chunk) => (data += chunk))
    res.on('end', () => cb(data))
  }).on('error', (e) => errCb(e.message))
}

function httpsGetBuffer(url: string, cb: (data: Buffer) => void, errCb: (e: string) => void) {
  https.get(url, { headers: { 'User-Agent': 'skills-manager' } }, (res) => {
    if (res.statusCode === 302 || res.statusCode === 301) {
      httpsGetBuffer(res.headers.location!, cb, errCb)
      return
    }
    if (res.statusCode !== 200) {
      res.resume()
      errCb(`HTTP ${res.statusCode}`)
      return
    }
    const chunks: Buffer[] = []
    res.on('data', (chunk: Buffer) => chunks.push(chunk))
    res.on('end', () => cb(Buffer.concat(chunks)))
  }).on('error', (e) => errCb(e.message))
}

interface DiscoveredSkill {
  dirName: string
  apiPath: string
  name: string
  description: string
}

interface DiscoverResult {
  ok: boolean
  skillsBasePath: string
  skills: DiscoveredSkill[]
  error?: string
}

// Discover skills in a GitHub repo without installing anything.
// Checks skills/ subdir first, then falls back to root.
// Parses SKILL.md frontmatter for name + description.
function discoverSkills(repo: string): Promise<DiscoverResult> {
  return new Promise((resolve) => {
    const parts = repo.replace('https://github.com/', '').replace(/\/$/, '').split('/')
    const owner = parts[0]
    const repoName = parts[1]
    const subpath = parts.slice(2).join('/') // e.g. '.claude' from 'owner/repo/.claude'
    if (!owner || !repoName) return resolve({ ok: false, skillsBasePath: '', skills: [], error: 'Invalid repo format. Use owner/repo' })

    function parseSkillMdFrontmatter(content: string): { name: string; description: string } {
      const match = content.match(/^---\n([\s\S]*?)\n---/)
      if (!match) return { name: '', description: '' }
      try {
        const meta = yaml.load(match[1]) as { name?: string; description?: string }
        return { name: meta?.name || '', description: meta?.description || '' }
      } catch {
        return { name: '', description: '' }
      }
    }

    // Use GitHub's recursive tree API — one request gets all file paths
    httpsGet(
      `https://api.github.com/repos/${owner}/${repoName}/git/trees/HEAD?recursive=1`,
      (raw) => {
        let tree: { tree?: Array<{ path: string; type: string }> } = {}
        try { tree = JSON.parse(raw) } catch {
          return resolve({ ok: false, skillsBasePath: '', skills: [], error: 'Failed to parse GitHub response' })
        }
        if (!tree.tree) {
          const msg = (tree as { message?: string }).message || 'GitHub API error'
          return resolve({ ok: false, skillsBasePath: '', skills: [], error: msg })
        }

        // Find all SKILL.md files in the whole tree
        const allFiles = tree.tree
        const allSkillMdPaths = allFiles
          .filter((f) => (f.type === 'blob' && f.path.toLowerCase().endsWith('/skill.md')) || f.path.toLowerCase() === 'skill.md')
          .map((f) => f.path)

        // If a subpath was given, prefer SKILL.md files under that path.
        // Also try with a leading dot (e.g. "claude" → ".claude") for common hidden dirs.
        let skillMdPaths = allSkillMdPaths
        if (subpath) {
          const dotSubpath = '.' + subpath.replace(/^\./, '') // ensure leading dot variant
          const exactMatch = allSkillMdPaths.filter((p) => p.startsWith(subpath + '/'))
          const dotMatch = allSkillMdPaths.filter((p) => p.startsWith(dotSubpath + '/'))
          skillMdPaths = exactMatch.length > 0 ? exactMatch : dotMatch.length > 0 ? dotMatch : allSkillMdPaths
        }

        if (skillMdPaths.length === 0) {
          return resolve({ ok: true, skillsBasePath: subpath || '', skills: [] })
        }

        // Determine the common skillsBasePath (parent of all skill dirs)
        // e.g. ['skills/pdf/SKILL.md', 'skills/docx/SKILL.md'] → basePath='skills'
        // e.g. ['.claude/skills/foo/SKILL.md'] → basePath='.claude/skills'
        // e.g. ['SKILL.md'] → basePath='' (single-skill repo)
        const skillDirPaths = skillMdPaths.map((p) => p.split('/').slice(0, -1).join('/')) // dir containing SKILL.md
        const isSingleSkill = skillDirPaths.length === 1 && skillDirPaths[0] === ''
        const skillsBasePath = isSingleSkill ? ':root:' : (() => {
          // Find common parent
          const parts0 = skillDirPaths[0].split('/')
          let common = parts0.slice(0, -1) // parent of the skill dir
          for (const p of skillDirPaths.slice(1)) {
            const segs = p.split('/').slice(0, -1)
            while (common.length > 0 && segs.slice(0, common.length).join('/') !== common.join('/')) {
              common = common.slice(0, -1)
            }
          }
          return common.join('/')
        })()

        // Fetch each SKILL.md and build result
        const skills: DiscoveredSkill[] = []
        let pending = skillMdPaths.length

        skillMdPaths.forEach((skillMdPath) => {
          const dirPath = skillMdPath.split('/').slice(0, -1).join('/')
          const dirName = isSingleSkill ? repoName : (dirPath.split('/').pop() || repoName)
          const apiPath = dirPath
          const rawUrl = `https://raw.githubusercontent.com/${owner}/${repoName}/HEAD/${skillMdPath}`

          httpsGet(rawUrl, (content) => {
            const meta = parseSkillMdFrontmatter(content)
            skills.push({ dirName, apiPath, name: meta.name || dirName, description: meta.description })
            if (--pending === 0) resolve({ ok: true, skillsBasePath, skills })
          }, () => {
            skills.push({ dirName, apiPath, name: dirName, description: '' })
            if (--pending === 0) resolve({ ok: true, skillsBasePath, skills })
          })
        })
      },
      (err) => resolve({ ok: false, skillsBasePath: '', skills: [], error: err })
    )
  })
}

// Recursively download a GitHub directory (contents API) into a local folder.
// Returns true if all items were downloaded successfully.
function downloadDir(
  owner: string,
  repoName: string,
  apiPath: string,
  localDestDir: string,
  onProgress: (msg: string) => void,
  ref?: string
): Promise<boolean> {
  return new Promise((resolve) => {
    const url = `https://api.github.com/repos/${owner}/${repoName}/contents/${apiPath}${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`
    httpsGet(url, (raw) => {
      let items: Array<{ name: string; type: string; download_url: string | null; path: string }> = []
      try {
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) {
          const msg = (parsed as { message?: string })?.message || 'Unexpected response'
          onProgress(`  Error: ${msg}${apiPath ? ` (path: ${apiPath})` : ' (root)'}`)
          return resolve(false)
        }
        items = parsed
      } catch {
        onProgress('  Error: Failed to parse GitHub response')
        return resolve(false)
      }

      try { fs.mkdirSync(localDestDir, { recursive: true }) } catch { /* ignore */ }

      const files = items.filter((f) => f.type === 'file')
      const dirs = items.filter((f) => f.type === 'dir')
      let pending = files.length + dirs.length
      if (pending === 0) return resolve(true)

      let allOk = true
      const done = (ok = true) => {
        if (!ok) allOk = false
        if (--pending === 0) resolve(allOk)
      }

      for (const file of files) {
        if (!file.download_url) { done(false); continue }
        httpsGetBuffer(file.download_url, (content) => {
          try {
            fs.writeFileSync(path.join(localDestDir, file.name), content)
            done()
          } catch {
            done(false)
          }
        }, (err) => {
          onProgress(`  Could not download ${file.path}: ${err}`)
          done(false)
        })
      }

      for (const dir of dirs) {
        downloadDir(owner, repoName, dir.path, path.join(localDestDir, dir.name), onProgress, ref)
          .then((ok) => done(ok))
      }
    }, (err) => {
      onProgress(`  Network error: ${err}`)
      resolve(false)
    })
  })
}

// Install selected skills from a GitHub repo into target agent's skills folder.
async function installFromGitHub(
  repo: string,
  targetAgent: string,
  skillsToInstall: { dirName: string; apiPath: string }[],
  onProgress: (msg: string) => void
): Promise<{ ok: boolean; installed: string[]; error?: string }> {
  const targetBase = allTargets()[targetAgent]
  if (!targetBase) return { ok: false, installed: [], error: `Unknown agent: ${targetAgent}` }

  const repoParts = repo.replace('https://github.com/', '').replace(/\/$/, '').split('/')
  const owner = repoParts[0]
  const repoName = repoParts[1]
  if (!owner || !repoName) return { ok: false, installed: [], error: 'Invalid repo format. Use owner/repo' }

  try { fs.mkdirSync(targetBase, { recursive: true }) } catch { /* ignore */ }

  const installed: string[] = []
  let lastError: string | undefined

  for (const skill of skillsToInstall) {
    const { dirName, apiPath } = skill
    const destDir = path.join(targetBase, dirName)

    if (fs.existsSync(destDir)) {
      onProgress(`Skipping ${dirName} (already exists)`)
      continue
    }

    onProgress(`Installing ${dirName}...`)
    const stagedCopy = staged.get(stageKey(owner, repoName, apiPath))
    let ok: boolean
    let sha: string
    if (stagedCopy && fs.existsSync(stagedCopy.dir)) {
      fs.cpSync(stagedCopy.dir, destDir, { recursive: true })
      sha = stagedCopy.sha
      ok = true
    } else {
      sha = await latestSha(`${owner}/${repoName}`, apiPath)
      ok = await downloadDir(owner, repoName, apiPath, destDir, onProgress)
    }
    if (ok) {
      writeOrigin(destDir, { repo: `${owner}/${repoName}`, path: apiPath, sha, installedAt: new Date().toISOString() })
      installed.push(dirName)
      onProgress(`✓ ${dirName} installed`)
    } else {
      lastError = `Failed to install ${dirName}`
      try { fs.rmSync(destDir, { recursive: true, force: true }) } catch { /* ignore */ }
    }
  }

  return { ok: !lastError, installed, error: lastError }
}

ipcMain.handle('skills:delete', (_e, skillPath: string) => deleteSkill(skillPath))

ipcMain.handle('skills:listAgentPaths', () => listAgentPaths())

ipcMain.handle('skills:copyToAgent', (_e, skillPath: string, targetAgent: string) =>
  copySkillToAgent(skillPath, targetAgent)
)

ipcMain.handle('skills:discoverSkills', (_e, repo: string) => discoverSkills(repo))

ipcMain.handle('skills:installFromGitHub', async (e, repo: string, targetAgent: string, skillsToInstall: { dirName: string; apiPath: string }[]) => {
  return installFromGitHub(repo, targetAgent, skillsToInstall, (msg) => {
    e.sender.send('skills:installProgress', msg)
  })
})

// ── Collections ──────────────────────────────────────────────────────────────
interface Collection {
  id: string
  name: string
  skillIds: string[]
}

function getCollectionsPath() {
  return path.join(app.getPath('userData'), 'collections.json')
}

function readCollections(): Collection[] {
  try { return JSON.parse(fs.readFileSync(getCollectionsPath(), 'utf-8')) } catch { return [] }
}

function writeCollections(cols: Collection[]) {
  fs.writeFileSync(getCollectionsPath(), JSON.stringify(cols, null, 2))
}

ipcMain.handle('collections:list', () => readCollections())

ipcMain.handle('collections:create', (_e, name: string) => {
  const cols = readCollections()
  const col: Collection = { id: Date.now().toString(), name, skillIds: [] }
  writeCollections([...cols, col])
  return col
})

ipcMain.handle('collections:delete', (_e, id: string) => {
  writeCollections(readCollections().filter((c) => c.id !== id))
})

ipcMain.handle('collections:addSkill', (_e, collectionId: string, skillId: string) => {
  const cols = readCollections()
  writeCollections(cols.map((c) =>
    c.id === collectionId && !c.skillIds.includes(skillId)
      ? { ...c, skillIds: [...c.skillIds, skillId] }
      : c
  ))
})

ipcMain.handle('collections:removeSkill', (_e, collectionId: string, skillId: string) => {
  const cols = readCollections()
  writeCollections(cols.map((c) =>
    c.id === collectionId ? { ...c, skillIds: c.skillIds.filter((id) => id !== skillId) } : c
  ))
})

ipcMain.handle('skills:openInExplorer', (_e, skillPath: string) => {
  shell.openPath(skillPath)
})

ipcMain.handle('skills:openExternal', (_e, url: string) => {
  shell.openExternal(url)
})

ipcMain.handle('skills:getGithubToken', () => {
  return readConfig().githubToken || ''
})

ipcMain.handle('skills:setGithubToken', (_e, token: string) => {
  const config = readConfig()
  if (token) config.githubToken = token
  else delete config.githubToken
  writeConfig(config)
})

ipcMain.handle('feedback:submit', async (_event, feedback: {
  category?: string
  rating?: number
  message?: string
  email?: string
}) => {
  const message = feedback.message?.trim()
  if (!message || message.length > 4000) {
    return { ok: false, error: 'Please enter feedback between 1 and 4,000 characters.' }
  }

  try {
    const response = await fetch('https://sm.idoevergreen.me/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: ['bug', 'idea', 'general'].includes(feedback.category ?? '') ? feedback.category : 'general',
        rating: Number.isInteger(feedback.rating) && feedback.rating! >= 1 && feedback.rating! <= 5
          ? feedback.rating
          : undefined,
        message,
        email: feedback.email?.trim() || undefined,
        source: 'desktop',
        appVersion: app.getVersion(),
        platform: process.platform,
      }),
    })
    if (!response.ok) return { ok: false, error: 'Feedback could not be sent right now.' }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Check your internet connection and try again.' }
  }
})

ipcMain.handle('skills:searchMarketplace', async (_e, query: string, page: number) => {
  function doGet(url: string, headers: Record<string, string>): Promise<{ ok: boolean; data?: any; error?: string }> {
    return new Promise((resolve) => {
      const req = https.get(url, { headers }, (res) => {
        if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location) {
          doGet(new URL(res.headers.location, url).toString(), headers).then(resolve)
          return
        }
        let data = ''
        res.on('data', (chunk) => (data += chunk))
        res.on('end', () => {
          const status = res.statusCode ?? 0
          if (status < 200 || status >= 300) {
            resolve({ ok: false, error: `Registry request failed (HTTP ${status})` })
            return
          }
          try {
            resolve({ ok: true, data: JSON.parse(data) })
          } catch {
            resolve({ ok: false, error: `Registry returned non-JSON (HTTP ${res.statusCode}): ${data.slice(0, 200)}` })
          }
        })
      })
      req.on('error', (e) => resolve({ ok: false, error: e.message }))
    })
  }
  const params = new URLSearchParams({ q: query, type: 'skills', limit: '24', page: String(page) })
  const marketplace = await doGet(`https://mcpmarket.com/api/search?${params}`, {
    'Accept': 'application/json',
    'User-Agent': 'skills-manager-desktop',
    'Referer': 'https://mcpmarket.com/',
  })
  if (marketplace.ok && Array.isArray(marketplace.data?.skills)) return marketplace

  const githubToken = getGithubToken()
  const githubHeaders: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'skills-manager-desktop',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (githubToken) githubHeaders.Authorization = `Bearer ${githubToken}`
  const githubQuery = query.trim() ? `${query.trim()} topic:agent-skills` : 'topic:agent-skills'
  const githubParams = new URLSearchParams({
    q: githubQuery,
    sort: 'stars',
    order: 'desc',
    per_page: '24',
    page: String(page),
  })
  const github = await doGet(`https://api.github.com/search/repositories?${githubParams}`, githubHeaders)
  if (!github.ok) return { ok: false, error: `${marketplace.error ?? 'Marketplace unavailable'}; ${github.error ?? 'GitHub fallback unavailable'}` }

  const items = Array.isArray(github.data?.items) ? github.data.items : []
  return {
    ok: true,
    data: {
      source: 'github',
      skills: items.map((item: any) => ({
        id: item.id,
        name: item.name,
        slug: item.name,
        github: item.full_name,
        owner: { name: item.owner?.login ?? '', url: item.owner?.html_url ?? '' },
        description: item.description ?? '',
        github_stars: item.stargazers_count ?? 0,
      })),
      pagination: { hasMore: (github.data?.total_count ?? 0) > page * 24 },
    },
  }
})


// ── Projects (repo-local skill folders) ─────────────────────────────────────
const PROJECT_SKILL_DIRS: Record<string, string> = {
  'Claude Code': path.join('.claude', 'skills'),
  'Cursor': path.join('.cursor', 'skills'),
  'Codex': path.join('.agents', 'skills'),
  'GitHub Copilot': path.join('.github', 'skills'),
  'Gemini CLI': path.join('.gemini', 'skills'),
  'Windsurf': path.join('.windsurf', 'skills'),
  'OpenCode': path.join('.opencode', 'skills'),
}
const PROJECT_SEPARATOR = ' · '

let watcher: FSWatcher | null = null

function getProjectsPath() {
  return path.join(app.getPath('userData'), 'projects.json')
}

function readProjects(): string[] {
  try {
    const value = JSON.parse(fs.readFileSync(getProjectsPath(), 'utf-8'))
    return Array.isArray(value) ? value.filter((p): p is string => typeof p === 'string') : []
  } catch {
    return []
  }
}

function writeProjects(projects: string[]) {
  fs.mkdirSync(path.dirname(getProjectsPath()), { recursive: true })
  fs.writeFileSync(getProjectsPath(), JSON.stringify(projects, null, 2))
}

function projectTargets(): Record<string, string> {
  const targets: Record<string, string> = {}
  for (const project of readProjects()) {
    for (const [agent, rel] of Object.entries(PROJECT_SKILL_DIRS)) {
      targets[`${agent}${PROJECT_SEPARATOR}${path.basename(project)}`] = path.join(project, rel)
    }
  }
  return targets
}

function allTargets(): Record<string, string> {
  return { ...TOOL_PATHS, ...projectTargets() }
}

// Only touch folders that sit directly inside a known skills directory.
function isManagedSkillPath(skillPath: string): boolean {
  // A linked skill points somewhere else; replacing or editing it would write outside the skills folder.
  try { if (fs.lstatSync(skillPath).isSymbolicLink()) return false } catch { return false }
  const parent = path.dirname(path.resolve(skillPath))
  const roots = [...Object.keys(TOOL_PATHS).flatMap(getToolPaths), ...Object.values(projectTargets())]
  return roots.some((root) => path.resolve(root) === parent)
}

ipcMain.handle('projects:list', () => readProjects())

ipcMain.handle('projects:add', async () => {
  const res = await dialog.showOpenDialog(win!, { title: 'Add a project folder', properties: ['openDirectory'] })
  if (res.canceled || !res.filePaths[0]) return readProjects()
  const projects = [...new Set([...readProjects(), res.filePaths[0]])]
  writeProjects(projects)
  watcher?.add(Object.values(PROJECT_SKILL_DIRS).map((rel) => path.join(res.filePaths[0], rel)))
  win?.webContents.send('skills:changed')
  return projects
})

ipcMain.handle('projects:remove', (_e, project: string) => {
  const projects = readProjects().filter((p) => p !== project)
  writeProjects(projects)
  win?.webContents.send('skills:changed')
  return projects
})

// ── Skill files, origins and hashing ────────────────────────────────────────
const ORIGIN_FILE = '.skills-manager.json'
const MAX_SKILL_FILES = 500
const MAX_FILE_BYTES = 5 * 1024 * 1024

interface SkillOrigin {
  repo: string
  path: string
  sha: string
  // Branch, tag or commit the skill was installed from; the default branch when absent.
  ref?: string
  installedAt: string
}

function readOrigin(skillPath: string): SkillOrigin | null {
  try {
    const origin = JSON.parse(fs.readFileSync(path.join(skillPath, ORIGIN_FILE), 'utf-8'))
    return typeof origin?.repo === 'string' && typeof origin?.path === 'string' ? origin : null
  } catch {
    return null
  }
}

function writeOrigin(skillPath: string, origin: SkillOrigin) {
  try { fs.writeFileSync(path.join(skillPath, ORIGIN_FILE), JSON.stringify(origin, null, 2)) } catch { /* ignore */ }
}

function readSkillFiles(dir: string, skipped: string[] = []): { path: string; data: Buffer }[] {
  const files: { path: string; data: Buffer }[] = []
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue
      const full = path.join(current, entry.name)
      const rel = path.relative(dir, full).split(path.sep).join('/')
      if (rel === ORIGIN_FILE) continue
      if (entry.isDirectory()) walk(full)
      else if (entry.isSymbolicLink()) skipped.push(rel)
      else if (!entry.isFile()) continue
      else if (files.length >= MAX_SKILL_FILES || fs.statSync(full).size > MAX_FILE_BYTES) skipped.push(rel)
      else files.push({ path: rel, data: fs.readFileSync(full) })
    }
  }
  if (fs.existsSync(dir)) walk(dir)
  return files.sort((a, b) => a.path.localeCompare(b.path))
}

function textFiles(dir: string, skipped?: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const file of readSkillFiles(dir, skipped)) {
    out[file.path] = file.data.includes(0) ? '' : file.data.toString('utf-8')
  }
  return out
}

function hashSkill(dir: string): string {
  const hash = crypto.createHash('sha256')
  for (const file of readSkillFiles(dir)) {
    hash.update(file.path).update('\0').update(file.data).update('\0')
  }
  return hash.digest('hex')
}

function scanSkillDir(dir: string): SafetyReport {
  const skipped: string[] = []
  const report = scanFiles(Object.entries(textFiles(dir, skipped)).map(([p, content]) => ({ path: p, content })))
  if (!skipped.length) return report
  const findings = [...report.findings, {
    rule: 'unscanned',
    severity: 'medium' as const,
    message: `${skipped.length} file${skipped.length === 1 ? ' was' : 's were'} not scanned (links, too large, or over the file limit)`,
    file: skipped[0],
    line: 0,
    snippet: skipped.slice(0, 5).join(', '),
  }]
  return { ...report, findings, verdict: verdictFor(findings) }
}

// Build the new copy next to the old one and swap, so a failed copy leaves the skill untouched.
function replaceSkillDir(source: string, dest: string) {
  const next = `${dest}.sm-new-${process.pid}`
  const previous = `${dest}.sm-old-${process.pid}`
  fs.rmSync(next, { recursive: true, force: true })
  try {
    // Copy the files behind a linked source, never the link itself; links inside the skill stay links.
    fs.cpSync(fs.realpathSync(source), next, { recursive: true, filter: (src) => path.basename(src) !== ORIGIN_FILE })
    if (fs.existsSync(path.join(dest, ORIGIN_FILE))) fs.copyFileSync(path.join(dest, ORIGIN_FILE), path.join(next, ORIGIN_FILE))
    fs.renameSync(dest, previous)
  } catch (e) {
    fs.rmSync(next, { recursive: true, force: true })
    throw e
  }
  try {
    fs.renameSync(next, dest)
  } catch (e) {
    fs.renameSync(previous, dest)
    fs.rmSync(next, { recursive: true, force: true })
    throw e
  }
  fs.rmSync(previous, { recursive: true, force: true })
}

function getJson<T>(url: string): Promise<T | null> {
  return new Promise((resolve) => {
    httpsGet(url, (raw) => {
      try { resolve(JSON.parse(raw) as T) } catch { resolve(null) }
    }, () => resolve(null))
  })
}

async function latestSha(repo: string, apiPath: string, ref?: string): Promise<string> {
  const query = (apiPath ? `&path=${encodeURIComponent(apiPath)}` : '') + (ref ? `&sha=${encodeURIComponent(ref)}` : '')
  const commits = await getJson<Array<{ sha?: string }>>(`https://api.github.com/repos/${repo}/commits?per_page=1${query}`)
  return Array.isArray(commits) && typeof commits[0]?.sha === 'string' ? commits[0].sha : ''
}

// Remote skills are downloaded once to a temp folder so they can be scanned
// and diffed before anything is written to an agent's folder.
const staged = new Map<string, { dir: string; sha: string }>()

function stageKey(owner: string, repoName: string, apiPath: string, ref = '') {
  return `${owner}/${repoName}@${ref}::${apiPath}`
}

async function stageRemote(owner: string, repoName: string, apiPath: string, fresh = false, ref?: string): Promise<{ dir: string; sha: string } | null> {
  const key = stageKey(owner, repoName, apiPath, ref)
  const existing = staged.get(key)
  if (existing && fs.existsSync(existing.dir) && !fresh) return existing
  if (existing) fs.rmSync(path.dirname(existing.dir), { recursive: true, force: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-manager-'))
  const dest = path.join(tmp, 'skill')
  // Read the commit before downloading so a push mid-download is reported as a later update.
  const sha = await latestSha(`${owner}/${repoName}`, apiPath, ref)
  const ok = await downloadDir(owner, repoName, apiPath, dest, () => {}, ref)
  if (!ok) {
    fs.rmSync(tmp, { recursive: true, force: true })
    staged.delete(key)
    return null
  }
  const copy = { dir: dest, sha }
  staged.set(key, copy)
  return copy
}

function parseRepo(repo: string): [string, string] | null {
  const [owner, repoName] = repo.replace('https://github.com/', '').replace(/\/$/, '').split('/')
  return owner && repoName ? [owner, repoName] : null
}

app.on('will-quit', () => {
  for (const { dir } of staged.values()) fs.rmSync(path.dirname(dir), { recursive: true, force: true })
})

// ── Safety scan ─────────────────────────────────────────────────────────────
ipcMain.handle('skills:scanSkill', (_e, skillPath: string) => scanSkillDir(skillPath))

ipcMain.handle('skills:scanRemote', async (_e, repo: string, apiPath: string) => {
  const parsed = parseRepo(repo)
  if (!parsed) return { ok: false, error: 'Invalid repo format. Use owner/repo' }
  const copy = await stageRemote(parsed[0], parsed[1], apiPath)
  if (!copy) return { ok: false, error: 'Could not download the skill to scan it' }
  return { ok: true, report: scanSkillDir(copy.dir) }
})

// ── Upstream updates ────────────────────────────────────────────────────────
ipcMain.handle('skills:checkUpdate', async (_e, skillPath: string) => {
  const origin = readOrigin(skillPath)
  if (!origin) return { tracked: false }
  const sha = await latestSha(origin.repo, origin.path, origin.ref)
  if (!sha) return { tracked: true, repo: origin.repo, error: 'Could not reach GitHub' }
  return { tracked: true, repo: origin.repo, hasUpdate: sha !== origin.sha, latestSha: sha }
})

ipcMain.handle('skills:previewUpdate', async (_e, skillPath: string) => {
  const origin = readOrigin(skillPath)
  const parsed = origin && parseRepo(origin.repo)
  if (!origin || !parsed) return { ok: false, error: 'This skill was not installed from GitHub' }
  const copy = await stageRemote(parsed[0], parsed[1], origin.path, true, origin.ref)
  if (!copy) return { ok: false, error: 'Could not download the new version' }
  return { ok: true, changes: diffFileSets(textFiles(skillPath), textFiles(copy.dir)), safety: scanSkillDir(copy.dir) }
})

ipcMain.handle('skills:applyUpdate', async (_e, skillPath: string) => {
  const origin = readOrigin(skillPath)
  const parsed = origin && parseRepo(origin.repo)
  if (!origin || !parsed) return { ok: false, error: 'This skill was not installed from GitHub' }
  if (!isManagedSkillPath(skillPath)) return { ok: false, error: 'Skill is outside a known skills folder' }
  const copy = await stageRemote(parsed[0], parsed[1], origin.path, false, origin.ref)
  if (!copy) return { ok: false, error: 'Could not download the new version' }
  try {
    replaceSkillDir(copy.dir, skillPath)
    writeOrigin(skillPath, { ...origin, sha: copy.sha, installedAt: new Date().toISOString() })
    staged.delete(stageKey(parsed[0], parsed[1], origin.path, origin.ref))
    return { ok: true }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

// ── Drift between agents ────────────────────────────────────────────────────
ipcMain.handle('skills:getDrift', () => {
  const projects = readProjects()
  return findDrift(scanAllTools().flatMap((t) => t.skills.map((s) => ({
    dirName: path.basename(s.path),
    tool: s.tool,
    path: s.path,
    hash: hashSkill(s.path),
    // Only skills in a project's own skill folders belong to that project.
    scope: projects.find((p) => Object.values(PROJECT_SKILL_DIRS).some((d) => path.dirname(s.path) === path.join(p, d))) ?? '',
  }))))
})

ipcMain.handle('skills:compare', (_e, fromPath: string, toPath: string) =>
  diffFileSets(textFiles(fromPath), textFiles(toPath))
)

ipcMain.handle('skills:sync', (_e, sourcePath: string, targetPaths: string[]) => {
  const synced: string[] = []
  for (const target of targetPaths) {
    if (path.resolve(target) === path.resolve(sourcePath) || !isManagedSkillPath(target) || !fs.existsSync(target)) continue
    replaceSkillDir(sourcePath, target)
    synced.push(target)
  }
  return { ok: true, synced }
})

// ── Editor ──────────────────────────────────────────────────────────────────
ipcMain.handle('skills:readSkillMd', (_e, skillPath: string) => {
  try { return fs.readFileSync(path.join(skillPath, 'SKILL.md'), 'utf-8') } catch { return '' }
})

ipcMain.handle('skills:writeSkillMd', (_e, skillPath: string, content: string) => {
  if (!isManagedSkillPath(skillPath)) return { ok: false, error: 'Skill is outside a known skills folder' }
  try {
    fs.writeFileSync(path.join(skillPath, 'SKILL.md'), content, 'utf-8')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

// Resolve the deepest existing parent so links inside a checkout can't send writes elsewhere.
function resolvesInside(dir: string, root: string): boolean {
  let existing = dir
  while (!fs.existsSync(existing) && path.dirname(existing) !== existing) existing = path.dirname(existing)
  const real = fs.realpathSync(existing)
  const realRoot = fs.realpathSync(root)
  const rel = path.relative(realRoot, real)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

ipcMain.handle('skills:create', (_e, dirName: string, content: string, agents: string[]) => {
  if (!NAME_PATTERN.test(dirName) || dirName.length > 64) return { ok: false, error: 'Invalid skill name', created: [], skipped: [] }
  const targets = allTargets()
  const created: string[] = []
  const skipped: string[] = []
  const projects = readProjects()
  try {
    for (const agent of agents) {
      const project = targets[agent] && projects.find((p) => Object.values(PROJECT_SKILL_DIRS).some((rel) => path.join(p, rel) === targets[agent]))
      if (project && !resolvesInside(path.join(targets[agent], dirName), project)) {
        return { ok: false, error: `${agent}: the skills folder links outside ${project}`, created, skipped }
      }
    }
    for (const agent of agents) {
      const base = targets[agent]
      if (!base) continue
      const dest = path.join(base, dirName)
      const copies = TOOL_PATHS[agent] ? getToolPaths(agent).map((p) => path.join(p, dirName)) : [dest]
      if (copies.some((p) => fs.existsSync(p))) { skipped.push(agent); continue }
      fs.mkdirSync(dest, { recursive: true })
      fs.writeFileSync(path.join(dest, 'SKILL.md'), content, 'utf-8')
      created.push(dest)
    }
    return { ok: true, created, skipped }
  } catch (e) {
    return { ok: false, error: String(e), created, skipped }
  }
})

// ── Skill packs ─────────────────────────────────────────────────────────────
let openedPack: SkillPack | null = null

ipcMain.handle('packs:export', async (_e, skillPaths: string[], name: string, format: 'file' | 'folder') => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'skill-pack'
  if (format === 'folder') {
    const res = await dialog.showOpenDialog(win!, { title: 'Export skills to a folder', properties: ['openDirectory', 'createDirectory'] })
    if (res.canceled || !res.filePaths[0]) return { ok: false, canceled: true }
    const dest = path.join(res.filePaths[0], 'skills')
    const skipped: string[] = []
    for (const skillPath of skillPaths) {
      const out = path.join(dest, path.basename(skillPath))
      if (fs.existsSync(out)) { skipped.push(path.basename(skillPath)); continue }
      fs.cpSync(skillPath, out, { recursive: true, filter: (src) => path.basename(src) !== ORIGIN_FILE })
    }
    return { ok: true, path: dest, skipped }
  }
  const res = await dialog.showSaveDialog(win!, {
    title: 'Save skill pack',
    defaultPath: `${slug}.${PACK_EXTENSION}`,
    filters: [{ name: 'Skill pack', extensions: [PACK_EXTENSION] }],
  })
  if (res.canceled || !res.filePath) return { ok: false, canceled: true }
  const pack: SkillPack = {
    format: PACK_FORMAT,
    version: 1,
    name,
    createdAt: new Date().toISOString(),
    skills: skillPaths.map((skillPath) => ({
      name: path.basename(skillPath),
      files: readSkillFiles(skillPath).map((f) => ({ path: f.path, data: f.data.toString('base64') })),
    })),
  }
  fs.writeFileSync(res.filePath, JSON.stringify(pack))
  return { ok: true, path: res.filePath }
})

ipcMain.handle('packs:open', async () => {
  const res = await dialog.showOpenDialog(win!, {
    title: 'Open skill pack',
    properties: ['openFile'],
    filters: [{ name: 'Skill pack', extensions: [PACK_EXTENSION, 'json'] }],
  })
  if (res.canceled || !res.filePaths[0]) return { ok: false, canceled: true }
  try {
    openedPack = parsePack(fs.readFileSync(res.filePaths[0], 'utf-8'))
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  return {
    ok: true,
    name: openedPack.name,
    skills: openedPack.skills.map((skill) => ({
      name: skill.name,
      fileCount: skill.files.length,
      safety: scanFiles(skill.files.map((f) => {
        const data = Buffer.from(f.data, 'base64')
        return { path: f.path, content: data.includes(0) ? '' : data.toString('utf-8') }
      })),
    })),
  }
})

ipcMain.handle('packs:install', (_e, skillNames: string[], targets: string[]) => {
  if (!openedPack) return { ok: false, installed: [], error: 'Open a pack first' }
  const targetPaths = allTargets()
  const installed: string[] = []
  const skipped: string[] = []
  for (const target of targets) {
    const base = targetPaths[target]
    if (!base) continue
    for (const skill of openedPack.skills.filter((s) => skillNames.includes(s.name))) {
      const dest = path.join(base, skill.name)
      if (fs.existsSync(dest)) {
        skipped.push(`${skill.name} (${target})`)
        continue
      }
      for (const file of skill.files) {
        const out = path.join(dest, ...file.path.split('/'))
        fs.mkdirSync(path.dirname(out), { recursive: true })
        fs.writeFileSync(out, Buffer.from(file.data, 'base64'))
      }
      installed.push(`${skill.name} (${target})`)
    }
  }
  return { ok: true, installed, skipped }
})

app.whenReady().then(() => {
  createWindow()

  // Watch skill directories and notify renderer on any change
  const watchPaths = [...Object.keys(TOOL_PATHS).flatMap(getToolPaths), ...Object.values(projectTargets())]
  watcher = chokidar.watch(watchPaths, {
    ignoreInitial: true,
    depth: 2,
    awaitWriteFinish: { stabilityThreshold: 400, pollInterval: 100 },
  })
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  watcher.on('all', () => {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      if (win) win.webContents.send('skills:changed')
    }, 500)
  })

  // Check for updates silently after startup (production only)
  if (!process.env.VITE_DEV_SERVER_URL && process.env.NODE_ENV !== 'test' && !isAdHocSignedMacApp()) {
    autoUpdater.checkForUpdatesAndNotify()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
