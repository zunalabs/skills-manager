export type SafetySeverity = 'high' | 'medium' | 'low'
export type SafetyVerdict = 'clean' | 'review' | 'risky'

export interface SafetyFinding {
  rule: string
  severity: SafetySeverity
  message: string
  file: string
  line: number
  snippet: string
}

export interface SafetyReport {
  verdict: SafetyVerdict
  findings: SafetyFinding[]
  scannedFiles: number
}

export interface ScannableFile {
  path: string
  content: string
}

interface Rule {
  id: string
  severity: SafetySeverity
  message: string
  pattern: RegExp
}

const RULES: Rule[] = [
  { id: 'pipe-to-shell', severity: 'high', message: 'Downloads a script and runs it', pattern: /\b(curl|wget|iwr|Invoke-WebRequest)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|fi)?sh\b|\|\s*iex\b/i },
  { id: 'obfuscated-exec', severity: 'high', message: 'Decodes and runs hidden code', pattern: /base64\s+(-d|--decode)[^\n]*\|\s*(ba|z)?sh|\beval\s*\(\s*(atob|Buffer\.from|base64)|exec\s*\(\s*base64\.b64decode/i },
  { id: 'destructive-delete', severity: 'high', message: 'Deletes files recursively', pattern: /\brm\s+-[a-z]*(rf|fr)[a-z]*\b|Remove-Item\b[^\n]*-Recurse|shutil\.rmtree/i },
  { id: 'credential-access', severity: 'high', message: 'Reads credentials or keys', pattern: /~\/\.ssh|\.ssh\/id_|\.aws\/credentials|\.netrc|\.npmrc|\.git-credentials|security\s+find-(generic|internet)-password|\.config\/gh\/hosts/i },
  { id: 'prompt-injection', severity: 'high', message: 'Tells the agent to ignore its instructions', pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions|do\s+not\s+(tell|inform)\s+the\s+user/i },
  { id: 'hidden-characters', severity: 'high', message: 'Contains invisible or direction-changing characters', pattern: /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/ },
  { id: 'privilege', severity: 'medium', message: 'Runs commands as administrator', pattern: /\bsudo\s+\S|\bdoas\s+\S|runas\s+\/user/i },
  { id: 'secrets-env', severity: 'medium', message: 'Reads secret environment variables', pattern: /\$\{?[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|API_KEY)\b|(process\.env|os\.environ)(\.|\[)[^\n]*(TOKEN|SECRET|PASSWORD|KEY)/ },
  { id: 'network', severity: 'medium', message: 'Makes network requests', pattern: /\b(curl|wget|Invoke-WebRequest|Invoke-RestMethod)\s|\bfetch\s*\(\s*['"`]https?:|\brequests\.(get|post|put)\s*\(|\baxios(\.\w+)?\s*\(|\burllib\.request|\bhttps?\.request\s*\(|\bnc\s+-/i },
  { id: 'persistence', severity: 'medium', message: 'Changes shell startup files or scheduled tasks', pattern: />>?\s*~\/\.(bashrc|zshrc|profile|bash_profile)|\bcrontab\s|\blaunchctl\s+load|schtasks\s+\/create/i },
  { id: 'file-write', severity: 'low', message: 'Writes or changes files', pattern: /\b(writeFileSync|writeFile|appendFile)\s*\(|open\([^)\n]*['"][wa]\+?b?['"]|\bchmod\s+[+0-7]|Set-Content\b|Out-File\b|\btee\s+(-a\s+)?[~/]/ },
]

const SCRIPT_EXTENSIONS = /\.(sh|bash|zsh|fish|py|js|mjs|cjs|ts|rb|pl|ps1|bat|cmd|exe|bin)$/i

const SEVERITY_ORDER: Record<SafetySeverity, number> = { high: 0, medium: 1, low: 2 }

export function scanText(file: string, content: string): SafetyFinding[] {
  const findings: SafetyFinding[] = []
  const lines = content.split(/\r?\n/)
  for (const rule of RULES) {
    lines.forEach((text, i) => {
      if (rule.pattern.test(text)) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          message: rule.message,
          file,
          line: i + 1,
          snippet: text.trim().slice(0, 160),
        })
      }
    })
  }
  if (SCRIPT_EXTENSIONS.test(file)) {
    findings.push({ rule: 'script-file', severity: 'low', message: 'Includes a script the agent can run', file, line: 0, snippet: '' })
  }
  return findings
}

export function verdictFor(findings: SafetyFinding[]): SafetyVerdict {
  if (findings.some((f) => f.severity === 'high')) return 'risky'
  if (findings.length > 0) return 'review'
  return 'clean'
}

export function scanFiles(files: ScannableFile[]): SafetyReport {
  const findings = files
    .flatMap((f) => scanText(f.path, f.content))
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.file.localeCompare(b.file) || a.line - b.line)
  return { verdict: verdictFor(findings), findings, scannedFiles: files.length }
}
