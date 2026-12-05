import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('skillsAPI', {
  platform: process.platform,
  architecture: process.arch,
  windowControl: (action: 'minimize' | 'maximize' | 'close') => ipcRenderer.invoke('window:control', action),
  editAction: (action: 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll') => ipcRenderer.invoke('window:edit', action),
  trackTelemetry: (eventName: string, properties?: Record<string, string | number | boolean>) =>
    ipcRenderer.invoke('telemetry:track', eventName, properties),
  scanAll: () => ipcRenderer.invoke('skills:scanAll'),
  getReadme: (skillPath: string) => ipcRenderer.invoke('skills:getReadme', skillPath),
  listTemplates: (skillPath: string) => ipcRenderer.invoke('skills:listTemplates', skillPath),
  readTemplate: (skillPath: string, templateName: string) =>
    ipcRenderer.invoke('skills:readTemplate', skillPath, templateName),
  delete: (skillPath: string) => ipcRenderer.invoke('skills:delete', skillPath),
  listAgentPaths: () => ipcRenderer.invoke('skills:listAgentPaths'),
  copyToAgent: (skillPath: string, targetAgent: string) =>
    ipcRenderer.invoke('skills:copyToAgent', skillPath, targetAgent),
  discoverSkills: (repo: string) => ipcRenderer.invoke('skills:discoverSkills', repo),
  installFromGitHub: (repo: string, targetAgent: string, skillsToInstall: { dirName: string; apiPath: string }[]) =>
    ipcRenderer.invoke('skills:installFromGitHub', repo, targetAgent, skillsToInstall),
  onInstallProgress: (cb: (msg: string) => void) => {
    ipcRenderer.on('skills:installProgress', (_e, msg) => cb(msg))
    return () => ipcRenderer.removeAllListeners('skills:installProgress')
  },
  openInExplorer: (skillPath: string) => ipcRenderer.invoke('skills:openInExplorer', skillPath),
  openExternal: (url: string) => ipcRenderer.invoke('skills:openExternal', url),
  submitFeedback: (feedback: { category: 'bug' | 'idea' | 'general'; rating?: number; message: string; email?: string }) =>
    ipcRenderer.invoke('feedback:submit', feedback),
  searchMarketplace: (query: string, page: number) => ipcRenderer.invoke('skills:searchMarketplace', query, page),
  getGithubToken: () => ipcRenderer.invoke('skills:getGithubToken'),
  setGithubToken: (token: string) => ipcRenderer.invoke('skills:setGithubToken', token),
  // Collections
  listCollections: () => ipcRenderer.invoke('collections:list'),
  createCollection: (name: string) => ipcRenderer.invoke('collections:create', name),
  deleteCollection: (id: string) => ipcRenderer.invoke('collections:delete', id),
  addToCollection: (collectionId: string, skillId: string) => ipcRenderer.invoke('collections:addSkill', collectionId, skillId),
  removeFromCollection: (collectionId: string, skillId: string) => ipcRenderer.invoke('collections:removeSkill', collectionId, skillId),
  // File watching
  scanSkill: (skillPath: string) => ipcRenderer.invoke('skills:scanSkill', skillPath),
  scanRemote: (repo: string, apiPath: string) => ipcRenderer.invoke('skills:scanRemote', repo, apiPath),
  checkUpdate: (skillPath: string) => ipcRenderer.invoke('skills:checkUpdate', skillPath),
  previewUpdate: (skillPath: string) => ipcRenderer.invoke('skills:previewUpdate', skillPath),
  applyUpdate: (skillPath: string) => ipcRenderer.invoke('skills:applyUpdate', skillPath),
  getDrift: () => ipcRenderer.invoke('skills:getDrift'),
  compareSkills: (fromPath: string, toPath: string) => ipcRenderer.invoke('skills:compare', fromPath, toPath),
  syncSkill: (sourcePath: string, targetPaths: string[]) => ipcRenderer.invoke('skills:sync', sourcePath, targetPaths),
  readSkillMd: (skillPath: string) => ipcRenderer.invoke('skills:readSkillMd', skillPath),
  createSkill: (dirName: string, content: string, agents: string[]) => ipcRenderer.invoke('skills:create', dirName, content, agents),
  writeSkillMd: (skillPath: string, content: string) => ipcRenderer.invoke('skills:writeSkillMd', skillPath, content),
  listProjects: () => ipcRenderer.invoke('projects:list'),
  addProject: () => ipcRenderer.invoke('projects:add'),
  removeProject: (project: string) => ipcRenderer.invoke('projects:remove', project),
  exportPack: (skillPaths: string[], name: string, format: 'file' | 'folder') =>
    ipcRenderer.invoke('packs:export', skillPaths, name, format),
  openPack: () => ipcRenderer.invoke('packs:open'),
  installPack: (skillNames: string[], targets: string[]) => ipcRenderer.invoke('packs:install', skillNames, targets),
  onSkillsChanged: (cb: () => void) => {
    ipcRenderer.on('skills:changed', cb)
    return () => ipcRenderer.removeListener('skills:changed', cb)
  },
})
