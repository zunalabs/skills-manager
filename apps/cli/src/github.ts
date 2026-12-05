export interface RemoteSkill {
  dirName: string
  path: string
  files: string[]
}

export interface RepoRef {
  owner: string
  repo: string
  subpath: string
  // Branch, tag or commit from a /tree/ or /blob/ link; HEAD otherwise.
  revision: string
}

export function parseRepo(input: string): RepoRef | null {
  const cleaned = input.trim()
    .replace(/^https?:\/\/github\.com\//, '')
    .replace(/\.git$/, '')
    .replace(/\/$/, '')
  const [owner, repo, ...rest] = cleaned.split('/')
  if (!owner || !repo || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null
  const linked = (rest[0] === 'tree' || rest[0] === 'blob') && rest[1]
  const revision = linked ? rest[1] : 'HEAD'
  // A link to a SKILL.md means the folder that holds it.
  const subpath = (linked ? rest.slice(2) : rest).join('/').replace(/(^|\/)SKILL\.md$/i, '')
  return { owner, repo, subpath, revision }
}

// Mirrors discoverSkills in the desktop app: every folder holding a SKILL.md is a skill.
export function findSkills(paths: string[], repoName: string, subpath = ''): RemoteSkill[] {
  let skillMds = paths.filter((p) => p.toLowerCase() === 'skill.md' || p.toLowerCase().endsWith('/skill.md'))
  if (subpath) {
    const scoped = skillMds.filter((p) => p.startsWith(`${subpath}/`) || p === `${subpath}/SKILL.md`)
    const dotted = skillMds.filter((p) => p.startsWith(`.${subpath.replace(/^\./, '')}/`))
    skillMds = scoped.length ? scoped : dotted.length ? dotted : skillMds
  }
  return skillMds
    .map((md) => {
      const dir = md.split('/').slice(0, -1).join('/')
      const prefix = dir ? `${dir}/` : ''
      const nested = skillMds.filter((other) => other !== md && other.startsWith(prefix)).map((other) => other.split('/').slice(0, -1).join('/') + '/')
      const files = paths
        .filter((p) => p.startsWith(prefix) && !nested.some((n) => p.startsWith(n)))
        .map((p) => p.slice(prefix.length))
      return { dirName: dir.split('/').pop() || repoName, path: dir, files }
    })
    // Repos often mirror a skill in several folders; keep the shallowest copy of each name.
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path))
    .filter((skill, i, all) => all.findIndex((s) => s.dirName === skill.dirName) === i)
    .sort((a, b) => a.dirName.localeCompare(b.dirName))
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'User-Agent': 'skills-manager-cli', Accept: 'application/vnd.github+json' }
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

export async function listRepoFiles(ref: RepoRef): Promise<{ sha: string; paths: string[] }> {
  const res = await fetch(`https://api.github.com/repos/${ref.owner}/${ref.repo}/git/trees/${encodeURIComponent(ref.revision)}?recursive=1`, { headers: headers() })
  const body = await res.json() as { sha?: string; tree?: Array<{ path: string; type: string }>; message?: string }
  if (!res.ok || !body.tree) {
    const hint = res.status === 403 ? ' (GitHub rate limit; set GITHUB_TOKEN to raise it)' : ''
    throw new Error(`${body.message ?? `GitHub returned ${res.status}`}${hint}`)
  }
  return { sha: body.sha ?? '', paths: body.tree.filter((f) => f.type === 'blob').map((f) => f.path) }
}

export async function latestCommit(ref: RepoRef, skillPath: string): Promise<string> {
  const query = skillPath ? `&path=${encodeURIComponent(skillPath)}` : ''
  try {
    const res = await fetch(`https://api.github.com/repos/${ref.owner}/${ref.repo}/commits?per_page=1&sha=${encodeURIComponent(ref.revision)}${query}`, { headers: headers() })
    const commits = await res.json() as Array<{ sha?: string }>
    return Array.isArray(commits) ? commits[0]?.sha ?? '' : ''
  } catch {
    return ''
  }
}

export async function downloadFile(ref: RepoRef, filePath: string): Promise<Buffer> {
  const url = `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${encodeURIComponent(ref.revision)}/${filePath.split('/').map(encodeURIComponent).join('/')}`
  const res = await fetch(url, { headers: { 'User-Agent': 'skills-manager-cli' } })
  if (!res.ok) throw new Error(`Could not download ${filePath} (${res.status})`)
  return Buffer.from(await res.arrayBuffer())
}
