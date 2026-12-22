import os from 'node:os'
import path from 'node:path'

export interface Agent {
  name: string
  aliases: string[]
  dir: string
}

// Keep in sync with TOOL_PATHS in apps/desktop/electron/main.ts.
export function agents(home = os.homedir(), configHome = process.env.XDG_CONFIG_HOME || path.join(home, '.config')): Agent[] {
  return [
    { name: 'Claude Code', aliases: ['claude', 'claude-code'], dir: path.join(home, '.claude', 'skills') },
    { name: 'Cursor', aliases: ['cursor'], dir: path.join(home, '.cursor', 'skills') },
    { name: 'Gemini CLI', aliases: ['gemini'], dir: path.join(home, '.gemini', 'skills') },
    { name: 'Antigravity CLI', aliases: ['antigravity'], dir: path.join(home, '.gemini', 'antigravity-cli', 'skills') },
    { name: 'Windsurf', aliases: ['windsurf'], dir: path.join(home, '.codeium', 'windsurf', 'skills') },
    { name: 'Devin Desktop', aliases: ['devin'], dir: path.join(configHome, 'devin', 'skills') },
    { name: 'OpenCode', aliases: ['opencode'], dir: path.join(configHome, 'opencode', 'skills') },
    { name: 'Goose', aliases: ['goose'], dir: path.join(configHome, 'goose', 'skills') },
    { name: 'Codex', aliases: ['codex'], dir: path.join(home, '.agents', 'skills') },
    { name: 'GitHub Copilot', aliases: ['copilot', 'github-copilot'], dir: path.join(home, '.copilot', 'skills') },
    { name: 'Kilo Code', aliases: ['kilo', 'kilo-code'], dir: path.join(home, '.kilo', 'skills') },
    { name: 'Trae', aliases: ['trae'], dir: path.join(home, '.trae', 'skills') },
    { name: 'Rovo CLI', aliases: ['rovo'], dir: path.join(home, '.rovo', 'skills') },
  ]
}

// Project folders use the same layout the desktop app scans (PROJECT_SKILL_DIRS).
const PROJECT_DIRS: Record<string, string> = {
  'Claude Code': path.join('.claude', 'skills'),
  'Cursor': path.join('.cursor', 'skills'),
  'Codex': path.join('.agents', 'skills'),
  'GitHub Copilot': path.join('.github', 'skills'),
  'Gemini CLI': path.join('.gemini', 'skills'),
  'Windsurf': path.join('.windsurf', 'skills'),
  'OpenCode': path.join('.opencode', 'skills'),
}

export function projectAgents(project: string): Agent[] {
  return agents()
    .filter((agent) => PROJECT_DIRS[agent.name])
    .map((agent) => ({ ...agent, dir: path.join(project, PROJECT_DIRS[agent.name]) }))
}

export function resolveAgents(list: string, available: Agent[]): Agent[] {
  const wanted = list.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  if (wanted.includes('all')) return available
  return wanted.map((key) => {
    const agent = available.find((a) => a.aliases.includes(key) || a.name.toLowerCase() === key)
    if (!agent) throw new Error(`Unknown agent "${key}". Run "sm agents" to see the names.`)
    return agent
  })
}
