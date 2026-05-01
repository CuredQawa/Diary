const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Journals
  getJournals: () => ipcRenderer.invoke('get-journals'),
  createJournal: (name, color) => ipcRenderer.invoke('create-journal', name, color),
  updateJournal: (id, updates) => ipcRenderer.invoke('update-journal', id, updates),
  deleteJournal: (id) => ipcRenderer.invoke('delete-journal', id),

  // Entries
  getEntries: (journalId) => ipcRenderer.invoke('get-entries', journalId),
  getEntry: (journalId, entryId) => ipcRenderer.invoke('get-entry', journalId, entryId),
  saveEntry: (journalId, entryId, title, content) => ipcRenderer.invoke('save-entry', journalId, entryId, title, content),
  deleteEntry: (journalId, entryId) => ipcRenderer.invoke('delete-entry', journalId, entryId),
  getAllEntries: () => ipcRenderer.invoke('get-all-entries'),

  // Special days
  getSpecialDays: () => ipcRenderer.invoke('get-special-days'),
  addSpecialDay: (day) => ipcRenderer.invoke('add-special-day', day),
  deleteSpecialDay: (id) => ipcRenderer.invoke('delete-special-day', id),

  // Messages
  getMessages: () => ipcRenderer.invoke('get-messages'),
  addMessage: (msg) => ipcRenderer.invoke('add-message', msg),
  markMessageRead: (id) => ipcRenderer.invoke('mark-message-read', id),
  clearMessages: () => ipcRenderer.invoke('clear-messages'),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

  // Media
  selectFile: (filters) => ipcRenderer.invoke('select-file', filters),
  copyMediaFile: (sourcePath, journalId) => ipcRenderer.invoke('copy-media-file', sourcePath, journalId),
  getJournalPath: (journalId) => ipcRenderer.invoke('get-journal-path', journalId),

  // Search
  searchEntries: (query) => ipcRenderer.invoke('search-entries', query),

  // Import/Export
  exportJournals: (journalIds) => ipcRenderer.invoke('export-journals', journalIds),
  importJournals: () => ipcRenderer.invoke('import-journals'),

  // Internet time
  getInternetTime: () => ipcRenderer.invoke('get-internet-time'),

  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),

  // Menu events
  onNavigate: (callback) => ipcRenderer.on('navigate', (event, view) => callback(view))
});
