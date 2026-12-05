'use client'

import { useEffect, useState } from 'react'
import Faq from './Faq'
import { AgentIcon } from './AgentIcon'
import ScrollReveal from './ScrollReveal'
import { CardSpotlight } from './CardSpotlight'
import { TracingBeam } from './TracingBeam'
import { LampContainer } from './LampContainer'
import { ShootingStars } from './ShootingStars'
import { Spotlight } from './Spotlight'
import { HeroHighlight } from './HeroHighlight'
import { motion } from 'framer-motion'
import Image from 'next/image'
import FeedbackForm from './FeedbackForm'

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const, delay },
})

const agents = [
  'Claude Code',
  'Cursor',
  'Gemini CLI',
  'Antigravity CLI',
  'Windsurf',
  'Devin Desktop',
  'GitHub Copilot',
  'Goose',
  'OpenAI Codex',
  'OpenCode',
  'Kilo Code',
  'Trae',
]

const features = [
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <rect x="2" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <rect x="2" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
    title: 'Unified view',
    description:
      'See every skill installed across all your agents in one place. No more hunting through config directories.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M10 3v10M10 13l-3-3M10 13l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 16h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Install from GitHub',
    description:
      'Paste any GitHub repo URL and install skills with one click. Works with public repos and custom registries.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 10h6M13 10l-2.5-2.5M13 10l-2.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Copy between agents',
    description:
      'Found the perfect skill for Claude Code? Push it to Cursor or Copilot in seconds — no manual file copying.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M4 10h12M10 4v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
    title: 'Inspect before you use',
    description:
      'Read instructions and inspect included templates before copying a skill into another agent.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M10 2.5 4 5v4.5c0 3.7 2.6 6.9 6 8 3.4-1.1 6-4.3 6-8V5l-6-2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m7.5 10 1.8 1.8 3.2-3.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Safety scan',
    description:
      'Before a skill is installed, Skills Manager flags piped install scripts, network calls, file writes, credential reads and hidden characters.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M16 7a6.5 6.5 0 0 0-11.7-1.5M4 13a6.5 6.5 0 0 0 11.7 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M16 3v4h-4M4 17v-4h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Upstream updates',
    description:
      'Skills remember the GitHub repo they came from. When the author ships a new version, review the diff and safety scan, then update.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M6 3v14M14 3v14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M6 7h8M6 13h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
      </svg>
    ),
    title: 'Drift detection',
    description:
      'See when the same skill differs between Claude Code, Cursor and other agents. Compare the copies and make them all match in one click.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M2.5 5.5A1.5 1.5 0 0 1 4 4h3.5l1.5 2h7A1.5 1.5 0 0 1 17.5 7.5v7A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5v-9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 11h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Project skills',
    description:
      'Add a repo and manage its own .claude/skills, .cursor/skills and .agents/skills folders next to your global ones.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="m10 2.5 7 3.5v8l-7 3.5-7-3.5V6l7-3.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m3 6 7 3.5L17 6M10 9.5v8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Skill packs',
    description:
      'Bundle a set of skills into one file or a folder you can push to GitHub, so everyone on the team gets the same setup.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M12.5 3.5 16.5 7.5 7.5 16.5H3.5v-4l9-9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m10.5 5.5 4 4" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
    title: 'Create and edit skills',
    description:
      'Start a new skill from a template and add it to any agent in one step. Frontmatter is checked as you type against the Agent Skills format used by Claude Code, Cursor and Codex.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <rect x="2.5" y="3.5" width="15" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="m6 8 2.5 2L6 12M10.5 12.5H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'CLI companion',
    description:
      'Prefer the terminal? sm install owner/repo --agents claude,cursor runs the same safety scan and installs into each agent.',
  },
]

const GITHUB_URL = 'https://github.com/zunalabs/skills-manager'
const DISCORD_URL = 'https://discord.gg/5buvs6Td8D'
const HN_THREAD_URL = 'https://news.ycombinator.com/item?id=47423910'
const PRODUCT_HUNT_URL = 'https://www.producthunt.com/products/ai-skills-manager'
// Set to true once macOS builds are signed with a Developer ID and notarized.
const MAC_NOTARIZED = false

type DetectedOS = 'windows' | 'linux' | 'mac' | null
type Platform = 'windows' | 'linux' | 'mac'
type MacArch = 'arm64' | 'x64'

async function detectMacArch(): Promise<MacArch> {
  const uaData = (navigator as Navigator & {
    userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }> }
  }).userAgentData
  try {
    const { architecture } = (await uaData?.getHighEntropyValues?.(['architecture'])) ?? {}
    if (architecture === 'x86') return 'x64'
    if (architecture === 'arm') return 'arm64'
  } catch {}
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const renderer = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    if (/intel|amd|radeon/i.test(renderer)) return 'x64'
  } catch {}
  return 'arm64'
}

function WindowsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" fill="currentColor" aria-hidden>
      <path d="M0 12.402l35.687-4.86.016 34.423-35.67.203zm35.67 33.529l.028 34.453L.028 75.48.026 45.7zm4.326-39.025L87.314 0v41.527l-47.318.376zm47.329 39.349l-.066 41.344-47.318-6.63-.066-34.893z"/>
    </svg>
  )
}

function AppleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 384 512" fill="currentColor" aria-hidden>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  )
}

const PLATFORM_LABEL: Record<Platform, string> = { windows: 'Windows', linux: 'Linux', mac: 'Mac' }

function PlatformIcon({ platform }: { platform: Platform }) {
  if (platform === 'mac') return <AppleIcon />
  if (platform === 'linux') return <Image src="/linux.svg" alt="" width={14} height={14} />
  return <WindowsIcon />
}

function platformOrder(detectedOS: DetectedOS): Platform[] {
  if (detectedOS === 'mac') return ['mac', 'windows', 'linux']
  if (detectedOS === 'linux') return ['linux', 'windows', 'mac']
  return ['windows', 'linux', 'mac']
}

function downloadHref(platform: Platform, macArch: MacArch) {
  return `/api/download?platform=${platform === 'mac' ? `mac-${macArch}` : platform}`
}

const linkClass = 'inline-flex items-center gap-2 text-sm font-semibold px-6 py-3 rounded-full transition-colors'
const primaryClass = 'bg-white text-black hover:bg-neutral-100'
const secondaryClass = 'text-[#858585] border border-[rgba(255,255,255,0.12)] hover:border-[rgba(255,255,255,0.3)] hover:text-white'

function DownloadOptions({ detectedOS, macAvailable, macArch, center = false }: { detectedOS: DetectedOS; macAvailable: boolean; macArch: MacArch; center?: boolean }) {
  const platforms = platformOrder(detectedOS).filter((p) => p !== 'mac' || macAvailable)
  const macPending = detectedOS === 'mac' && !macAvailable

  return (
    <div className={`flex flex-wrap items-center gap-3 ${center ? 'justify-center' : 'justify-center md:justify-start'}`}>
      {macPending && (
        <span className={`${linkClass} ${secondaryClass} cursor-default`}>
          <AppleIcon />
          Mac version coming soon
        </span>
      )}
      {platforms.map((platform, i) => (
        <a
          key={platform}
          href={downloadHref(platform, macArch)}
          className={`${linkClass} ${i === 0 && !macPending ? primaryClass : secondaryClass}`}
        >
          <PlatformIcon platform={platform} />
          Download for {PLATFORM_LABEL[platform]}
        </a>
      ))}
    </div>
  )
}

const tipLinkClass = 'underline hover:text-white transition-colors'

function DownloadTip({ detectedOS, macAvailable, macArch }: { detectedOS: DetectedOS; macAvailable: boolean; macArch: MacArch }) {
  if (detectedOS === 'mac') {
    if (!macAvailable) return <p className="text-xs text-[#555]">Windows and Linux are available now.</p>
    const other: MacArch = macArch === 'arm64' ? 'x64' : 'arm64'
    return (
      <p className="text-xs text-[#555]">
        {!MAC_NOTARIZED && <>First launch blocked? System Settings → Privacy &amp; Security → &ldquo;Open Anyway&rdquo;. </>}
        <a href={downloadHref('mac', other)} className={tipLinkClass}>
          {other === 'x64' ? 'Intel Mac?' : 'Apple Silicon Mac?'}
        </a>
      </p>
    )
  }
  if (detectedOS === 'linux') {
    return (
      <p className="text-xs text-[#555]">
        Prefer a .deb? <a href="/api/download?platform=linux-deb" className={tipLinkClass}>Download the .deb package</a>.
      </p>
    )
  }
  return (
    <p className="text-xs text-[#555]">
      Windows SmartScreen? &ldquo;More info&rdquo; → &ldquo;Run anyway&rdquo;.{' '}
      <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={tipLinkClass}>Source is public.</a>
    </p>
  )
}

export default function Home() {
  const [downloads, setDownloads] = useState<number | null>(null)
  const [stars, setStars] = useState<number | null>(null)
  const [macAvailable, setMacAvailable] = useState(false)
  const [detectedOS, setDetectedOS] = useState<DetectedOS>(null)
  const [macArch, setMacArch] = useState<MacArch>('arm64')

  useEffect(() => {
    fetch('/api/downloads')
      .then((r) => r.json())
      .then((d) => {
        setDownloads(d.total)
        setStars(d.stars ?? null)
        setMacAvailable(Boolean(d.mac))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase()
    if (ua.includes('mac')) {
      setDetectedOS('mac')
      detectMacArch().then(setMacArch)
    } else if (ua.includes('linux')) setDetectedOS('linux')
    else setDetectedOS('windows')
  }, [])

  const downloadProps = { detectedOS, macAvailable, macArch }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    'name': 'Skills Manager',
    'operatingSystem': 'Windows, macOS, Linux',
    'applicationCategory': 'DeveloperApplication',
    'description': 'Universal AI agent skills manager for Claude Code, Cursor, Copilot, and more.',
    'offers': {
      '@type': 'Offer',
      'price': '0',
      'priceCurrency': 'USD'
    },
    'author': {
      '@type': 'Person',
      'name': 'ido evergreen',
      'url': 'https://idoevergreen.me'
    }
  }

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': [
      {
        '@type': 'Question',
        'name': 'What are skills?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': "Skills are reusable instruction sets that extend what an AI coding agent can do. They're typically markdown or text files that tell the agent how to handle specific tasks like enforcing commit message formats or following code styles."
        }
      },
      {
        '@type': 'Question',
        'name': 'Which agents are supported?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': 'Currently supported agents include Claude Code, Cursor, Gemini CLI, Antigravity CLI, Windsurf, Devin Desktop, GitHub Copilot, Goose, OpenAI Codex, OpenCode, Kilo Code, and Trae.'
        }
      },
      {
        '@type': 'Question',
        'name': 'Is it free?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': 'Yes. Skills Manager is open source under the MIT license and does not require an account. The website uses anonymous aggregate analytics, and the desktop app sends restricted anonymous usage events.'
        }
      }
    ]
  }

  return (
    <div className="min-h-screen text-white font-sans" style={{ background: '#0a0908' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Nav */}
      <header
        className="sticky top-0 z-50 border-b border-[rgba(255,255,255,0.06)] backdrop-blur-md"
        style={{ background: 'rgba(10,9,8,0.85)' }}
      >
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Image
            src="/brand/svg/lockup-on-dark.svg"
            alt="Skills Manager"
            width={327}
            height={72}
            priority
            className="h-7 w-auto"
          />
          <nav className="flex items-center gap-5">
            <a
              href={DISCORD_URL}
              className="text-[#858585] hover:text-[#5865F2] transition-colors"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Discord"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
              </svg>
            </a>
            <a
              href={GITHUB_URL}
              className="flex items-center gap-1.5 text-[#858585] hover:text-white transition-colors"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={stars != null ? `GitHub, ${stars} stars` : 'GitHub'}
            >
              <svg width="20" height="20" viewBox="0 0 15 15" fill="currentColor" aria-hidden>
                <path d="M7.5 0C3.36 0 0 3.36 0 7.5c0 3.31 2.15 6.12 5.13 7.11.38.07.52-.16.52-.36v-1.27c-2.1.46-2.54-.99-2.54-.99-.34-.87-.84-1.1-.84-1.1-.69-.47.05-.46.05-.46.76.05 1.16.78 1.16.78.67 1.15 1.77.82 2.2.63.07-.49.26-.82.48-1.01-1.68-.19-3.44-.84-3.44-3.73 0-.82.29-1.5.78-2.02-.08-.19-.34-.96.07-2 0 0 .64-.2 2.08.77a7.26 7.26 0 0 1 1.9-.26c.64 0 1.29.09 1.9.26 1.44-.97 2.08-.77 2.08-.77.41 1.04.15 1.81.07 2 .49.53.78 1.2.78 2.02 0 2.9-1.77 3.54-3.45 3.73.27.23.51.69.51 1.39v2.06c0 .2.13.44.52.36A7.51 7.51 0 0 0 15 7.5C15 3.36 11.64 0 7.5 0Z" />
              </svg>
              {stars != null && <span className="text-xs tabular-nums">{stars.toLocaleString()}</span>}
            </a>
            <a
              href="#download"
              className="hidden sm:inline-flex items-center text-xs font-semibold px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-100 transition-colors"
            >
              Download
            </a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[rgba(255,255,255,0.06)]">
        <ShootingStars minDelay={800} maxDelay={3000} starWidth={12} />
        <Spotlight className="-top-40 left-0 md:-top-20 md:left-60" fill="white" />
        <HeroHighlight className="pt-14 pb-24 md:pt-20 md:pb-32">
        <div className="max-w-6xl mx-auto px-6">

          {/* Two-column: headline left, description right */}
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-start mb-14">

            {/* Left — headline + CTAs */}
            <div>
              <motion.h1
                className="font-heading text-[2.5rem] sm:text-[3.25rem] md:text-[4rem] leading-[1.05] mb-10"
                style={{ letterSpacing: '-0.025em' }}
                {...fadeUp(0)}
              >
                One place for<br />all your AI skills.
              </motion.h1>
              <motion.p
                className="text-[1rem] leading-relaxed text-[#858585] mb-10 md:hidden"
                {...fadeUp(0.05)}
              >
                Install skills from GitHub, read them before you trust them, and copy them between agents. No more digging through hidden config folders.
              </motion.p>

              <motion.div id="download" className="flex flex-col items-start gap-3 scroll-mt-24" {...fadeUp(0.1)}>
                <DownloadOptions {...downloadProps} />
                <DownloadTip {...downloadProps} />
              </motion.div>
            </div>

            {/* Right — description only */}
            <div className="hidden md:block md:pt-3">
              <motion.p
                className="text-[1rem] leading-relaxed text-[#858585]"
                {...fadeUp(0.05)}
              >
                Install skills from GitHub, read them before you trust them, and copy them between agents. No more digging through hidden config folders.
              </motion.p>
            </div>
          </div>

          {/* App screenshot */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          >
            <img
              src="/app-screenshot.png"
              alt="Skills Manager showing a skill's instructions and the Copy to agent panel"
              width={1920}
              height={1080}
              className="rounded-2xl border border-[rgba(255,255,255,0.08)] w-full"
            />
          </motion.div>

          <motion.div className="flex flex-wrap items-center justify-between gap-4 mt-5" {...fadeUp(0.3)}>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#444]">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
                Open source · MIT · No accounts
              </span>
              {downloads != null && <span>{downloads.toLocaleString()} downloads</span>}
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#858585] transition-colors">
                Source on GitHub
              </a>
            </div>
            <a
              href="https://www.producthunt.com/products/ai-skills-manager?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-ai-skills-manager"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                alt="AI Skills Manager on Product Hunt"
                width={200}
                height={43}
                src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1102479&theme=dark&t=1773999174865"
              />
            </a>
          </motion.div>

        </div>
        </HeroHighlight>
      </section>

      {/* Video */}
      {/* Replace YOUTUBE_VIDEO_ID with the actual YouTube video ID once uploaded */}
      {(() => {
        const YOUTUBE_VIDEO_ID = 'touNnaNVqo8'
        if (!YOUTUBE_VIDEO_ID) return null
        return (
          <section className="border-t border-[rgba(255,255,255,0.06)] py-20">
            <div className="max-w-4xl mx-auto px-6">
              <ScrollReveal>
                <p className="text-center text-xs uppercase tracking-widest text-[#858585] mb-4">
                  See it in action
                </p>
                <h2
                  className="font-heading text-[1.75rem] sm:text-[2.25rem] text-center mb-10"
                  style={{ letterSpacing: '-0.01em' }}
                >
                  Watch the demo
                </h2>
              </ScrollReveal>
              <ScrollReveal delay={100}>
                <div
                  className="relative rounded-2xl overflow-hidden border border-[rgba(255,255,255,0.08)]"
                  style={{ aspectRatio: '16/9', background: '#0d0c0b' }}
                >
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${YOUTUBE_VIDEO_ID}?rel=0&modestbranding=1`}
                    title="Skills Manager demo"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                    className="absolute inset-0 w-full h-full"
                    style={{ border: 0 }}
                  />
                </div>
              </ScrollReveal>
            </div>
          </section>
        )
      })()}

      {/* Agent marquee */}
      <section className="border-t border-[rgba(255,255,255,0.06)] py-16 overflow-hidden">
        <ScrollReveal>
          <p className="text-center text-xs uppercase tracking-widest text-[#858585] mb-8">
            Works with {agents.length} coding agents
          </p>
        </ScrollReveal>
        <div className="relative">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24"
            style={{ background: 'linear-gradient(to right, #0a0908, transparent)' }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24"
            style={{ background: 'linear-gradient(to left, #0a0908, transparent)' }}
          />
          <div className="flex">
            <div className="animate-marquee flex shrink-0 gap-3">
              {[...agents, ...agents].map((agent, i) => (
                <div key={i} className="flex flex-col items-center gap-2 px-6 shrink-0">
                  <AgentIcon agent={agent} size={28} />
                  <span className="text-xs text-[#858585] whitespace-nowrap">{agent}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features + FAQ with tracing beam */}
      <TracingBeam>
        {/* Features */}
        <section className="border-t border-[rgba(255,255,255,0.06)]">
          <LampContainer>
            <h2
              className="font-heading text-[1.75rem] sm:text-[2.25rem] text-center mb-3 text-white"
              style={{ letterSpacing: '-0.01em' }}
            >
              Everything you need
            </h2>
            <p className="text-center text-sm text-[#858585]">
              Stop managing skills manually. Skills Manager handles it all.
            </p>
          </LampContainer>

          <div className="max-w-6xl mx-auto px-6 pt-8 pb-20">
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-px rounded-2xl overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >
              {features.map((f, i) => (
                <ScrollReveal
                  key={f.title}
                  delay={(i % 2) * 80}
                  className={features.length % 2 === 1 && i === features.length - 1 ? 'sm:col-span-2' : undefined}
                >
                  <CardSpotlight
                    className="p-8 group h-full"
                    style={{ background: '#0a0908' }}
                  >
                    <div
                      className="relative z-10 w-9 h-9 rounded-xl flex items-center justify-center mb-5 border border-[rgba(255,255,255,0.06)] text-[#858585] group-hover:text-white group-hover:border-[rgba(255,255,255,0.12)] transition-colors"
                      style={{ background: 'rgba(255,255,255,0.03)' }}
                    >
                      {f.icon}
                    </div>
                    <h3 className="relative z-10 text-sm font-semibold mb-2">{f.title}</h3>
                    <p className="relative z-10 text-sm text-[#858585] leading-relaxed">{f.description}</p>
                  </CardSpotlight>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="border-t border-[rgba(255,255,255,0.06)] py-20">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollReveal>
              <p className="text-center text-xs uppercase tracking-widest text-[#858585] mb-12">
                What people are saying
              </p>
            </ScrollReveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  quote: "This solves a real annoyance. Having one place to manage and push skills across agents is a workflow I didn't know I needed.",
                  source: 'Product Hunt',
                  url: PRODUCT_HUNT_URL,
                },
                {
                  quote: "The fragmentation problem across agents is real. The unified view approach makes sense — this is exactly what we needed.",
                  source: 'Hacker News',
                  author: 'prateeksi',
                  url: 'https://news.ycombinator.com/item?id=47424726',
                },
                {
                  quote: "The skills discoverability problem is real — I end up rediscovering the same prompt patterns across projects.",
                  source: 'Hacker News',
                },
                {
                  quote: "As someone using agents but not at home with NPM, I like this. Simple, direct, does what it says.",
                  source: 'Hacker News',
                  author: 'teekert',
                  url: 'https://news.ycombinator.com/item?id=47424136',
                },
                {
                  quote: "Every time I want to test the same skill in Cursor or another agent, it's manual file copying and adjusting paths.",
                  source: 'Product Hunt',
                  url: PRODUCT_HUNT_URL,
                },
                {
                  quote: "We need a unified skill marketplace for different agents — good work, this is a step in the right direction.",
                  source: 'Hacker News',
                },
              ].map((t: { quote: string; source: string; author?: string; url?: string }, i) => (
                <ScrollReveal key={i} delay={i * 60}>
                  <div className="rounded-xl border border-[rgba(255,255,255,0.07)] bg-[rgba(255,255,255,0.02)] p-6 flex flex-col gap-4 h-full">
                    <p className="text-[#c8c3bc] text-sm leading-relaxed flex-1">&ldquo;{t.quote}&rdquo;</p>
                    <a
                      href={t.url ?? (t.source === 'Product Hunt' ? PRODUCT_HUNT_URL : HN_THREAD_URL)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 w-fit text-[#555] hover:text-[#c8c3bc] transition-colors"
                    >
                      {t.source === 'Product Hunt' ? (
                        <svg width="14" height="14" viewBox="0 0 58 58" xmlns="http://www.w3.org/2000/svg">
                          <circle cx="29" cy="29" r="29" fill="#DA552F"/>
                          <path d="M33.138 29.24h-8.284v-8.772h8.284a4.386 4.386 0 1 1 0 8.772m0-14.62H19.006v29.24h5.848v-8.772h8.284c5.652 0 10.234-4.582 10.234-10.234S38.79 14.62 33.138 14.62" fill="#fff"/>
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" height="14" viewBox="4 4 188 188" width="14">
                          <path d="m4 4h188v188h-188z" fill="#f60"/>
                          <path d="m73.2521756 45.01 22.7478244 47.39130083 22.7478244-47.39130083h19.56569631l-34.32352071 64.48661468v41.49338532h-15.98v-41.49338532l-34.32352071-64.48661468z" fill="#fff"/>
                        </svg>
                      )}
                      <span className="text-xs">{t.author ? `${t.author} on ${t.source}` : t.source}</span>
                    </a>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-[rgba(255,255,255,0.06)] py-20">
          <div className="max-w-2xl mx-auto px-6">
            <ScrollReveal>
              <h2
                className="font-heading text-[1.75rem] sm:text-[2.25rem] text-center mb-14"
                style={{ letterSpacing: '-0.01em' }}
              >
                FAQ
              </h2>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <Faq macAvailable={macAvailable} />
            </ScrollReveal>
          </div>
        </section>
      </TracingBeam>

      {/* CTA */}
      <section className="border-t border-[rgba(255,255,255,0.06)] py-20 relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 60% 80% at 50% 100%, rgba(255,255,255,0.04) 0%, transparent 70%)',
          }}
        />
        <ScrollReveal className="relative max-w-6xl mx-auto px-6 text-center">
          <h2
            className="font-heading text-[1.75rem] sm:text-[2.25rem] mb-4"
            style={{ letterSpacing: '-0.01em' }}
          >
            Ready to get started?
          </h2>
          <p className="text-sm text-[#858585] mb-8">
            {macAvailable
              ? 'Free and open source for Windows, macOS, and Linux.'
              : 'Free and open source. Windows and Linux available now. Mac coming soon.'}
          </p>
          <div className="flex flex-col items-center justify-center gap-3">
            <DownloadOptions {...downloadProps} center />
            <DownloadTip {...downloadProps} />
          </div>
        </ScrollReveal>
      </section>

      {/* Feedback */}
      <section className="border-t border-[rgba(255,255,255,0.06)] py-20">
        <div className="max-w-xl mx-auto px-6">
          <ScrollReveal>
            <p className="text-center text-xs uppercase tracking-widest text-[#858585] mb-3">
              Share your thoughts
            </p>
            <h2
              className="font-heading text-[1.75rem] sm:text-[2.25rem] text-center mb-3"
              style={{ letterSpacing: '-0.01em' }}
            >
              What do you think?
            </h2>
            <p className="text-center text-sm text-[#858585] mb-10">
              Bug reports, feature ideas, or just a note — we read everything.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <FeedbackForm />
            <p className="text-center text-xs text-[#555] mt-6">
              Prefer a conversation?{' '}
              <a
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#858585] hover:text-white transition-colors underline"
              >
                Join our Discord
              </a>
            </p>
            <p className="text-center text-xs text-[#555] mt-2">
              Skills Manager is free and built by one person.{' '}
              <a
                href="https://github.com/sponsors/evergreenx"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#858585] hover:text-white transition-colors underline"
              >
                Sponsor the project
              </a>{' '}
              to keep updates coming.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[rgba(255,255,255,0.06)] py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center">
            <Image
              src="/brand/svg/lockup-on-dark.svg"
              alt="Skills Manager"
              width={327}
              height={72}
              className="h-7 w-auto"
            />
            <span className="text-sm text-[#858585] ml-2">by{' '}
              <a
                href="https://idoevergreen.me"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                ido evergreen
              </a>
            </span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/sponsors/evergreenx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[#858585] hover:text-white transition-colors"
            >
              Sponsor
            </a>
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[#858585] hover:text-white transition-colors"
            >
              Discord
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[#858585] hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a href="/privacy" className="text-sm text-[#858585] hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="text-sm text-[#858585] hover:text-white transition-colors">Terms</a>
<span className="text-sm text-[#858585]">© {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

    </div>
  )
}
