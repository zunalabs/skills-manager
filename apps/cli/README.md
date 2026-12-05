# sm — Skills Manager CLI

Install, scan and check AI agent skills from the terminal. It uses the same folders, safety scan and frontmatter checks as the [Skills Manager](https://sm.idoevergreen.me) desktop app.

```bash
npm install -g skills-manager-cli

sm install anthropics/skills --skill pdf --agents claude,cursor
sm list
sm scan ~/.claude/skills
sm check ./my-skill
sm agents
```

- `install` scans each skill before writing it. If the scan finds anything, it asks first, or you can pass `--yes`.
- `--project <dir>` targets a repo's `.claude/skills`, `.cursor/skills` and the other project folders.
- Installed skills record their GitHub source in `.skills-manager.json`, so the desktop app can offer updates.
- Set `GITHUB_TOKEN` to avoid GitHub's rate limit.
