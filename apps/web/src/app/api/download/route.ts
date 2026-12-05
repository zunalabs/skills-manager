import { NextRequest, NextResponse } from 'next/server'

const LATEST = 'https://github.com/zunalabs/skills-manager/releases/latest/download'

const FILES = {
  windows: `${LATEST}/Skills-Manager-Setup.exe`,
  linux: `${LATEST}/Skills-Manager-linux-x86_64.AppImage`,
  'linux-deb': `${LATEST}/Skills-Manager-linux-amd64.deb`,
  'mac-arm64': `${LATEST}/Skills-Manager-mac-arm64.dmg`,
  'mac-x64': `${LATEST}/Skills-Manager-mac-x64.dmg`,
}

export async function GET(req: NextRequest) {
  const platform = req.nextUrl.searchParams.get('platform') as keyof typeof FILES
  const url = FILES[platform]
  if (!url) return NextResponse.json({ error: 'Unknown platform' }, { status: 400 })

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL
  if (webhookUrl) {
    const country = req.headers.get('x-vercel-ip-country') ?? 'unknown'
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `⬇️ **Download** · \`${platform}\` · country: \`${country}\``,
          allowed_mentions: { parse: [] },
        }),
        signal: AbortSignal.timeout(2500),
      })
    } catch {
      // Analytics must never prevent the download redirect.
    }
  }

  return NextResponse.redirect(url, { status: 302 })
}
