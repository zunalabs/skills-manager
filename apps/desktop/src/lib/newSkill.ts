import yaml from 'js-yaml'

export type SkillTemplate = 'blank' | 'workflow' | 'style'

export const SKILL_TEMPLATES: { id: SkillTemplate; label: string; body: string }[] = [
  {
    id: 'blank',
    label: 'Blank',
    body: '# {{title}}\n\nDescribe what the agent should do.\n',
  },
  {
    id: 'workflow',
    label: 'Step-by-step task',
    body: '# {{title}}\n\n## When to use\n\n- \n\n## Steps\n\n1. \n2. \n3. \n\n## Done when\n\n- \n',
  },
  {
    id: 'style',
    label: 'Code style rules',
    body: '# {{title}}\n\n## Do\n\n- \n\n## Don\'t\n\n- \n\n## Example\n\n```\n\n```\n',
  },
]

export function toSkillName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '')
}

function toTitle(name: string): string {
  return name.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
}

export function buildSkillMd(name: string, description: string, template: SkillTemplate): string {
  const frontmatter = yaml.dump({ name, description: description.trim() }, { lineWidth: -1 }).trimEnd()
  const body = (SKILL_TEMPLATES.find((t) => t.id === template) ?? SKILL_TEMPLATES[0]).body
  return `---\n${frontmatter}\n---\n\n${body.replace('{{title}}', toTitle(name) || 'New skill')}`
}
