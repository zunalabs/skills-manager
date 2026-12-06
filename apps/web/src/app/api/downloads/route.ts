export const revalidate = 3600 // re-fetch at most once per hour

const REPO_API = 'https://api.github.com/repos/zunalabs/skills-manager'

export async function GET() {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`

  const [releases, repo] = await Promise.all([
    fetchJson(`${REPO_API}/releases`, headers),
    fetchJson(REPO_API, headers),
  ])

  const total: number = Array.isArray(releases)
    ? releases
        .flatMap((r: any) => r.assets as any[])
        .reduce((sum: number, a: any) => sum + (a.download_count ?? 0), 0)
    : 0

  return Response.json({
    total: total > 0 ? total : null,
    stars: typeof repo?.stargazers_count === 'number' ? repo.stargazers_count : null,
  })
}

async function fetchJson(url: string, headers: Record<string, string>) {
  try {
    const res = await fetch(url, { headers, next: { revalidate: 3600 } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}
