export interface ParsedArgs {
  command: string
  positionals: string[]
  flags: Record<string, string | boolean>
}

const SHORT: Record<string, string> = { a: 'agents', s: 'skill', y: 'yes', p: 'project', h: 'help', v: 'version' }

export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = []
  const flags: Record<string, string | boolean> = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') { positionals.push(...argv.slice(i + 1)); break }
    const long = arg.match(/^--([^=]+)(?:=(.*))?$/)
    const short = arg.match(/^-([a-zA-Z])$/)
    const key = long ? long[1] : short ? SHORT[short[1]] ?? short[1] : null
    if (!key) { positionals.push(arg); continue }
    if (long?.[2] !== undefined) { flags[key] = long[2]; continue }
    const next = argv[i + 1]
    if (BOOLEAN_FLAGS.has(key) || next === undefined || next.startsWith('-')) flags[key] = true
    else { flags[key] = next; i++ }
  }
  return { command: positionals.shift() ?? '', positionals, flags }
}

const BOOLEAN_FLAGS = new Set(['yes', 'force', 'help', 'version', 'json'])
