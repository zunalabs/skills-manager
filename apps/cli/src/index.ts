import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline/promises'
import type { SafetyReport } from '../../desktop/src/lib/safetyScan'
import { validateSkillMd } from '../../desktop/src/lib/frontmatter'
import { agents, projectAgents, resolveAgents, type Agent } from './agents'
import { parseArgs } from './args'
import { downloadFile, findSkills, latestCommit, listRepoFiles, parseRepo } from './github'
import { listSkills, replaceSkill, scanDir, scanRecord, writeSkill } from './skills'
import pkg from '../package.json'

const color = (code: number) => (text: string) => process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${code}m${text}\x1b[0m` : text
const red = color(31), yellow = color(33), green = color(32), dim = color(2), bold = color(1)

const HELP = `${bold('sm')} — manage AI agent skills from the terminal (v${pkg.version})

Usage:
  sm install <owner/repo> --agents claude,cursor [--skill name] [--project .] [--yes] [--force]
  sm list [--agents claude] [--project .]
  sm scan <path | owner/repo>
  sm check <path>
  sm agents

Options:
  -a, --agents   Comma-separated agents, or "all". See "sm agents".
  -s, --skill    Only install these skills (comma-separated folder names).
  -p, --project  Use a repo's .claude/skills, .cursor/skills, ... instead of your home folder.
  -y, --yes      Install even if the safety scan finds something.
      --force    Replace skills that are already installed.

Set GITHUB_TOKEN to avoid GitHub's rate limit.`

// Resolve the deepest existing parent so links inside a checkout can't send writes elsewhere.
function insideProject(dir: string, project: string): boolean {
  let existing = dir
  while (!fs.existsSync(existing)) existing = path.dirname(existing)
  const real = fs.realpathSync(existing)
  const root = fs.realpathSync(project)
  return real === root || real.startsWith(root + path.sep)
}

function targetAgents(flags: Record<string, string | boolean>): Agent[] {
  return typeof flags.project === 'string' || flags.project === true
    ? projectAgents(path.resolve(typeof flags.project === 'string' ? flags.project : '.'))
    : agents()
}

// Skill text is untrusted; strip control characters so it can't rewrite the terminal.
const plain = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')

function printReport(label: string, report: SafetyReport) {
  const badge = report.verdict === 'clean' ? green('clean') : report.verdict === 'review' ? yellow('review') : red('risky')
  console.log(`${bold(plain(label))}  ${badge}  ${dim(`${report.scannedFiles} file${report.scannedFiles === 1 ? '' : 's'} scanned`)}`)
  const shown = report.findings.slice(0, 6)
  for (const f of shown) {
    const sev = f.severity === 'high' ? red('high  ') : f.severity === 'medium' ? yellow('medium') : dim('low   ')
    console.log(`  ${sev} ${f.message} ${dim(`${plain(f.file)}:${f.line}`)}`)
    console.log(`         ${dim(plain(f.snippet))}`)
  }
  if (report.findings.length > shown.length) console.log(dim(`  …and ${report.findings.length - shown.length} more`))
}

async function confirm(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`${question} [y/N] `)
  rl.close()
  return /^y(es)?$/i.test(answer.trim())
}

async function install(repoArg: string | undefined, flags: Record<string, string | boolean>) {
  const ref = repoArg ? parseRepo(repoArg) : null
  if (!ref) throw new Error('Give a GitHub repo, e.g. "sm install anthropics/skills --agents claude"')
  if (typeof flags.agents !== 'string') throw new Error('Choose agents with --agents, e.g. --agents claude,cursor')
  const targets = resolveAgents(flags.agents, targetAgents(flags))
  if (flags.project) {
    const project = path.resolve(typeof flags.project === 'string' ? flags.project : '.')
    const outside = targets.filter((a) => !insideProject(a.dir, project))
    if (outside.length) throw new Error(`${outside.map((a) => a.dir).join(', ')} links outside ${project}; refusing to install there`)
  }

  const { paths } = await listRepoFiles(ref)
  let skills = findSkills(paths, ref.repo, ref.subpath)
  if (flags.skill === true) throw new Error('Give skill names after --skill, e.g. --skill pdf,docx')
  if (typeof flags.skill === 'string') {
    const wanted = flags.skill.split(',').map((s) => s.trim())
    const missing = wanted.filter((w) => !skills.some((s) => s.dirName === w))
    if (missing.length) throw new Error(`Not found in ${ref.owner}/${ref.repo}: ${missing.join(', ')}`)
    skills = skills.filter((s) => wanted.includes(s.dirName))
  }
  if (!skills.length) throw new Error(`No SKILL.md found in ${ref.owner}/${ref.repo}`)

  let installed = 0
  for (const skill of skills) {
    const prefix = skill.path ? `${skill.path}/` : ''
    const files: Record<string, Buffer> = {}
    for (const file of skill.files) files[file] = await downloadFile(ref, prefix + file)
    const report = scanRecord(files)
    printReport(skill.dirName, report)
    if (report.verdict !== 'clean' && !flags.yes && !(await confirm(`  Install ${skill.dirName} anyway?`))) {
      console.log(dim(`  Skipped ${skill.dirName}${process.stdin.isTTY ? '' : ' (pass --yes to install it without a prompt)'}`))
      continue
    }
    const sha = await latestCommit(ref, skill.path)
    for (const agent of targets) {
      const dest = path.join(agent.dir, skill.dirName)
      if (fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink()) { console.log(dim(`  ${agent.name}: ${skill.dirName} is a link, skipped`)); continue }
      const origin = { repo: `${ref.owner}/${ref.repo}`, path: skill.path, sha, ...(ref.revision !== 'HEAD' && { ref: ref.revision }), installedAt: new Date().toISOString() }
      if (fs.existsSync(dest)) {
        if (!flags.force) { console.log(dim(`  ${agent.name}: already installed (use --force to replace)`)); continue }
        replaceSkill(dest, files, origin)
      } else {
        writeSkill(dest, files, origin)
      }
      console.log(green(`  ✓ ${agent.name}`) + dim(`  ${dest.replace(os.homedir(), '~')}`))
      installed++
    }
  }
  console.log(installed ? `\nInstalled ${installed} cop${installed === 1 ? 'y' : 'ies'}.` : '\nNothing installed.')
}

function list(flags: Record<string, string | boolean>) {
  const available = targetAgents(flags)
  const chosen = typeof flags.agents === 'string' ? resolveAgents(flags.agents, available) : available
  let total = 0
  for (const agent of chosen) {
    const skills = listSkills(agent.dir)
    if (!skills.length) continue
    total += skills.length
    console.log(bold(agent.name) + dim(`  ${agent.dir.replace(os.homedir(), '~')}`))
    for (const s of skills) console.log(`  ${s.dirName}${s.description ? dim(`  ${s.description.slice(0, 80)}`) : ''}`)
  }
  if (!total) console.log('No skills found.')
}

async function scan(target: string | undefined) {
  if (!target) throw new Error('Give a skill folder or a GitHub repo to scan')
  if (fs.existsSync(target)) {
    const dir = path.resolve(target)
    const skillDirs = fs.existsSync(path.join(dir, 'SKILL.md')) ? [dir] : listSkills(dir).map((s) => s.path)
    if (!skillDirs.length) throw new Error(`No SKILL.md found in ${target}`)
    for (const d of skillDirs) printReport(path.basename(d), scanDir(d))
    return
  }
  const ref = parseRepo(target)
  if (!ref) throw new Error(`${target} is not a folder or a GitHub repo`)
  const { paths } = await listRepoFiles(ref)
  for (const skill of findSkills(paths, ref.repo, ref.subpath)) {
    const prefix = skill.path ? `${skill.path}/` : ''
    const files: Record<string, string> = {}
    for (const file of skill.files) files[file] = (await downloadFile(ref, prefix + file)).toString('utf-8')
    printReport(skill.dirName, scanRecord(files))
  }
}

function check(target: string | undefined): boolean {
  if (!target) throw new Error('Give a skill folder to check')
  const dir = path.resolve(target)
  const skillDirs = fs.existsSync(path.join(dir, 'SKILL.md')) ? [dir] : listSkills(dir).map((s) => s.path)
  if (!skillDirs.length) throw new Error(`No SKILL.md found in ${target}`)
  let ok = true
  for (const d of skillDirs) {
    const issues = validateSkillMd(fs.readFileSync(path.join(d, 'SKILL.md'), 'utf-8'), path.basename(d))
    if (issues.some((i) => i.level === 'error')) ok = false
    console.log(`${bold(path.basename(d))}  ${issues.length ? '' : green('ok')}`)
    for (const issue of issues) console.log(`  ${issue.level === 'error' ? red('error  ') : yellow('warning')} ${issue.message}`)
  }
  return ok
}

function listAgents(flags: Record<string, string | boolean>) {
  for (const agent of targetAgents(flags)) {
    const count = listSkills(agent.dir).length
    console.log(`${agent.aliases[0].padEnd(12)} ${agent.name.padEnd(16)} ${dim(agent.dir.replace(os.homedir(), '~'))}${count ? `  ${count} skill${count === 1 ? '' : 's'}` : ''}`)
  }
}

async function main() {
  const { command, positionals, flags } = parseArgs(process.argv.slice(2))
  if (flags.version) return console.log(pkg.version)
  switch (command) {
    case 'install': case 'add': return install(positionals[0], flags)
    case 'list': case 'ls': return list(flags)
    case 'scan': return scan(positionals[0])
    case 'check': case 'validate': if (!check(positionals[0])) process.exitCode = 1; return
    case 'agents': return listAgents(flags)
    case '': case 'help': return console.log(HELP)
    default: throw new Error(`Unknown command "${command}". Run "sm help".`)
  }
}

main().catch((err: Error) => {
  console.error(red(`Error: ${err.message}`))
  process.exitCode = 1
})
