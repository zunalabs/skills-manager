import fs from 'node:fs'
import path from 'node:path'
import { scanFiles, type SafetyReport } from '../../desktop/src/lib/safetyScan'

// Same marker file the desktop app uses to track where a skill came from.
export const ORIGIN_FILE = '.skills-manager.json'

export interface InstalledSkill {
  dirName: string
  path: string
  description: string
}

export function listSkills(dir: string): InstalledSkill[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink()) && fs.existsSync(path.join(dir, entry.name, 'SKILL.md')))
    .map((entry) => {
      const md = fs.readFileSync(path.join(dir, entry.name, 'SKILL.md'), 'utf-8')
      const description = md.match(/^description:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? ''
      return { dirName: entry.name, path: path.join(dir, entry.name), description }
    })
    .sort((a, b) => a.dirName.localeCompare(b.dirName))
}

export function readSkillFiles(dir: string): Record<string, string> {
  const files: Record<string, string> = {}
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) { if (entry.name !== '.git' && entry.name !== 'node_modules') walk(full) }
      else if (entry.name !== ORIGIN_FILE && fs.statSync(full).size <= 1024 * 1024) files[path.relative(dir, full).split(path.sep).join('/')] = fs.readFileSync(full, 'utf-8')
    }
  }
  walk(dir)
  return files
}

export function scanRecord(files: Record<string, string | Buffer>): SafetyReport {
  return scanFiles(Object.entries(files).map(([file, content]) => ({ path: file, content: content.toString() })))
}

export function scanDir(dir: string): SafetyReport {
  return scanRecord(readSkillFiles(dir))
}

export function isSafeRelative(file: string): boolean {
  return !!file && !path.isAbsolute(file) && !file.split(/[\\/]/).some((part) => part === '..')
}

// Write the new copy next to the old one and swap, so a failed write keeps the installed skill.
export function replaceSkill(dest: string, files: Record<string, Buffer | string>, origin: Record<string, string>) {
  const next = `${dest}.sm-new-${process.pid}`
  const previous = `${dest}.sm-old-${process.pid}`
  fs.rmSync(next, { recursive: true, force: true })
  try {
    writeSkill(next, files, origin)
  } catch (e) {
    fs.rmSync(next, { recursive: true, force: true })
    throw e
  }
  fs.renameSync(dest, previous)
  try {
    fs.renameSync(next, dest)
  } catch (e) {
    fs.renameSync(previous, dest)
    fs.rmSync(next, { recursive: true, force: true })
    throw e
  }
  fs.rmSync(previous, { recursive: true, force: true })
}

export function writeSkill(dest: string, files: Record<string, Buffer | string>, origin: Record<string, string>) {
  fs.mkdirSync(dest, { recursive: true })
  for (const [file, content] of Object.entries(files)) {
    if (!isSafeRelative(file)) throw new Error(`Refusing to write unsafe path ${file}`)
    const target = path.join(dest, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  fs.writeFileSync(path.join(dest, ORIGIN_FILE), JSON.stringify(origin, null, 2))
}
