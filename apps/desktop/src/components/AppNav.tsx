import { useState } from 'react'
import { Compass, FilePlus2, Heart, Library, MessageSquare, Package, Plus, Settings2, X } from 'lucide-react'
import { APP_VERSION } from '../lib/appVersion'
import { dismissSupport, recordLaunch, shouldShowSupport, supportDismissedAt } from '../lib/supportPrompt'

const DISCORD_URL = 'https://discord.gg/5buvs6Td8D'
const SPONSOR_URL = 'https://github.com/sponsors/evergreenx'

let launchCount: number | null = null

function DiscordIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.32 4.37A19.8 19.8 0 0 0 15.4 2.8a13.7 13.7 0 0 0-.63 1.3 18.4 18.4 0 0 0-5.53 0 13.7 13.7 0 0 0-.64-1.3 19.7 19.7 0 0 0-4.92 1.53C.56 9.04-.29 13.6.13 18.1a19.9 19.9 0 0 0 6.04 3.05c.49-.66.92-1.36 1.29-2.1a12.9 12.9 0 0 1-2.03-.97l.5-.39a14.2 14.2 0 0 0 12.14 0l.5.39c-.65.38-1.33.71-2.03.97.37.74.8 1.44 1.29 2.1a19.8 19.8 0 0 0 6.04-3.05c.5-5.22-.84-9.74-3.55-13.73ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.19 0-2.16-1.08-2.16-2.42 0-1.33.95-2.42 2.16-2.42 1.2 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
    </svg>
  )
}

interface AppNavProps {
  view: 'skills' | 'discover'
  onViewChange: (view: 'skills' | 'discover') => void
  onInstall: () => void
  onNewSkill: () => void
  onSettings: () => void
  onFeedback: () => void
  onPacks: () => void
  totalSkills: number
}

export default function AppNav({
  view, onViewChange, onInstall, onNewSkill, onSettings, onFeedback, onPacks, totalSkills,
}: AppNavProps) {
  const openUrl = (url: string) => window.skillsAPI.openExternal(url)
  const [showSupport, setShowSupport] = useState(() => {
    launchCount ??= recordLaunch()
    return shouldShowSupport(launchCount, supportDismissedAt(), Date.now())
  })

  const closeSupport = () => {
    dismissSupport(Date.now())
    setShowSupport(false)
  }

  return (
    <aside className="app-nav">
      <div className="app-nav-brand">
        <div className="app-nav-logo" aria-hidden="true">
          <img src="./brand/mark-dark.svg" alt="" />
        </div>
        <div><strong>Skills Manager</strong></div>
      </div>

      <button className="nav-install" onClick={onInstall}><Plus size={15} /> Add skill</button>
      <button className="nav-new" onClick={onNewSkill}><FilePlus2 size={14} /> New skill</button>

      <nav className="app-nav-links" aria-label="Main navigation">
        <button className={view === 'skills' ? 'active' : ''} onClick={() => onViewChange('skills')}>
          <Library size={15} /><span>Skills</span><small>{totalSkills}</small>
        </button>
        <button className={view === 'discover' ? 'active' : ''} onClick={() => onViewChange('discover')}>
          <Compass size={15} /><span>Discover</span>
        </button>
        <button onClick={onPacks}>
          <Package size={15} /><span>Skill packs</span>
        </button>
      </nav>

      <div className="app-nav-footer">
        {showSupport && (
          <div className="support-card" role="note">
            <button className="support-card-close" onClick={closeSupport} aria-label="Dismiss"><X size={12} /></button>
            <strong>Enjoying Skills Manager?</strong>
            <p>It's free and built by one person. A small donation keeps updates coming.</p>
            <button className="support-card-cta" onClick={() => { openUrl(SPONSOR_URL); closeSupport() }}>
              <Heart size={13} /><span>Support the project</span>
            </button>
          </div>
        )}
        <button onClick={onSettings}><Settings2 size={15} /><span>Settings</span></button>
        <button onClick={onFeedback}><MessageSquare size={15} /><span>Send feedback</span></button>
        <button onClick={() => openUrl(DISCORD_URL)}><DiscordIcon /><span>Join Discord</span></button>
        <button onClick={() => openUrl(SPONSOR_URL)}><Heart size={15} /><span>Sponsor</span></button>
        <button className="nav-creator" onClick={() => openUrl('https://idoevergreen.me')}>
          <span>Built by ido evergreen</span><small>v{APP_VERSION}</small>
        </button>
      </div>
    </aside>
  )
}
