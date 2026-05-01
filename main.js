const { app, BrowserWindow, ipcMain, dialog, Menu, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const JSZip = require('jszip');

let mainWindow;
const DATA_DIR = path.join(__dirname, 'data');
const JOURNALS_DIR = path.join(DATA_DIR, 'journals');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const SPECIAL_DAYS_FILE = path.join(DATA_DIR, 'special-days.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(JOURNALS_DIR)) fs.mkdirSync(JOURNALS_DIR, { recursive: true });
}

function readJSON(filePath, defaultValue = []) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error('Error reading JSON:', filePath, e);
  }
  return defaultValue;
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function getLocalDateStr(date) {
  const d = date || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createWindow() {
  const settings = readJSON(SETTINGS_FILE, { theme: 'light' });
  const isDark = settings.theme === 'dark';

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    },
    title: '我的日记',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: isDark ? '#1e1e1e' : '#f5f5f7',
    autoHideMenuBar: true
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

// Window control IPC handlers
ipcMain.handle('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

// Journal IPC handlers
ipcMain.handle('get-journals', () => {
  const journals = [];
  if (fs.existsSync(JOURNALS_DIR)) {
    const dirs = fs.readdirSync(JOURNALS_DIR);
    for (const dir of dirs) {
      const metaPath = path.join(JOURNALS_DIR, dir, 'meta.json');
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        journals.push({ id: dir, ...meta });
      }
    }
  }
  return journals;
});

ipcMain.handle('create-journal', (event, name, color) => {
  const id = generateId();
  const journalPath = path.join(JOURNALS_DIR, id);
  fs.mkdirSync(journalPath, { recursive: true });
  fs.mkdirSync(path.join(journalPath, 'media'), { recursive: true });
  const meta = { name, color, created: new Date().toISOString() };
  writeJSON(path.join(journalPath, 'meta.json'), meta);
  return { id, ...meta };
});

ipcMain.handle('update-journal', (event, id, updates) => {
  const metaPath = path.join(JOURNALS_DIR, id, 'meta.json');
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    Object.assign(meta, updates);
    writeJSON(metaPath, meta);
    return { id, ...meta };
  }
  return null;
});

ipcMain.handle('delete-journal', (event, id) => {
  const journalPath = path.join(JOURNALS_DIR, id);
  if (fs.existsSync(journalPath)) {
    fs.rmSync(journalPath, { recursive: true, force: true });
  }
  return true;
});

// Entry IPC handlers
ipcMain.handle('get-entries', (event, journalId) => {
  const journalPath = path.join(JOURNALS_DIR, journalId);
  const entries = [];
  if (fs.existsSync(journalPath)) {
    const files = fs.readdirSync(journalPath).filter(f => f.endsWith('.md')).sort().reverse();
    for (const file of files) {
      const filePath = path.join(journalPath, file);
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const title = lines[0] || '无标题';
      const dateStr = lines[1] || '';
      const bodyStart = content.indexOf('\n', content.indexOf('\n') + 1) + 1;
      const body = content.substring(bodyStart);
      const plainText = body.replace(/[#*`>\[\]()!_~\-]/g, '').substring(0, 100);
      entries.push({
        id: file.replace('.md', ''),
        title,
        date: dateStr,
        preview: plainText
      });
    }
  }
  return entries;
});

ipcMain.handle('get-entry', (event, journalId, entryId) => {
  const filePath = path.join(JOURNALS_DIR, journalId, entryId + '.md');
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const title = lines[0] || '无标题';
    const dateStr = lines[1] || '';
    const bodyStart = content.indexOf('\n', content.indexOf('\n') + 1) + 1;
    const body = content.substring(bodyStart);
    return { title, date: dateStr, content: body };
  }
  return null;
});

ipcMain.handle('save-entry', (event, journalId, entryId, title, content) => {
  const journalPath = path.join(JOURNALS_DIR, journalId);
  if (!fs.existsSync(journalPath)) {
    fs.mkdirSync(journalPath, { recursive: true });
    fs.mkdirSync(path.join(journalPath, 'media'), { recursive: true });
  }

  if (!entryId) {
    const now = new Date();
    const dateStr = getLocalDateStr(now);
    const existingEntries = fs.readdirSync(journalPath)
      .filter(f => f.startsWith(dateStr) && f.endsWith('.md'))
      .sort();
    let suffix = '';
    if (existingEntries.length > 0) {
      suffix = '_' + (existingEntries.length + 1);
    }
    entryId = dateStr + suffix;
  }

  const filePath = path.join(journalPath, entryId + '.md');
  const dateStr = entryId.split('_')[0];
  const fileContent = title + '\n' + dateStr + '\n' + content;
  fs.writeFileSync(filePath, fileContent, 'utf-8');
  return { id: entryId, title, date: dateStr };
});

ipcMain.handle('delete-entry', (event, journalId, entryId) => {
  const filePath = path.join(JOURNALS_DIR, journalId, entryId + '.md');
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  return true;
});

ipcMain.handle('get-all-entries', () => {
  const entryMap = {};
  const journals = [];
  if (fs.existsSync(JOURNALS_DIR)) {
    const dirs = fs.readdirSync(JOURNALS_DIR);
    for (const dir of dirs) {
      const metaPath = path.join(JOURNALS_DIR, dir, 'meta.json');
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        journals.push({ id: dir, ...meta });
        const journalPath = path.join(JOURNALS_DIR, dir);
        const files = fs.readdirSync(journalPath).filter(f => f.endsWith('.md'));
        for (const file of files) {
          const dateKey = file.replace('.md', '').split('_')[0];
          if (!entryMap[dateKey]) entryMap[dateKey] = [];
          const content = fs.readFileSync(path.join(journalPath, file), 'utf-8');
          const title = content.split('\n')[0] || '无标题';
          entryMap[dateKey].push({
            journalId: dir,
            entryId: file.replace('.md', ''),
            title,
            journalName: meta.name,
            journalColor: meta.color
          });
        }
      }
    }
  }
  return { entryMap, journals };
});

// Special days handlers
ipcMain.handle('get-special-days', () => {
  return readJSON(SPECIAL_DAYS_FILE, []);
});

ipcMain.handle('add-special-day', (event, day) => {
  const days = readJSON(SPECIAL_DAYS_FILE, []);
  day.id = generateId();
  days.push(day);
  writeJSON(SPECIAL_DAYS_FILE, days);
  return day;
});

ipcMain.handle('delete-special-day', (event, id) => {
  let days = readJSON(SPECIAL_DAYS_FILE, []);
  days = days.filter(d => d.id !== id);
  writeJSON(SPECIAL_DAYS_FILE, days);
  return true;
});

// Messages handlers
ipcMain.handle('get-messages', () => {
  return readJSON(MESSAGES_FILE, []);
});

ipcMain.handle('add-message', (event, msg) => {
  const messages = readJSON(MESSAGES_FILE, []);
  msg.id = generateId();
  msg.read = false;
  msg.date = new Date().toISOString();
  messages.unshift(msg);
  writeJSON(MESSAGES_FILE, messages);
  return msg;
});

ipcMain.handle('mark-message-read', (event, id) => {
  const messages = readJSON(MESSAGES_FILE, []);
  const msg = messages.find(m => m.id === id);
  if (msg) {
    msg.read = true;
    writeJSON(MESSAGES_FILE, messages);
  }
  return true;
});

ipcMain.handle('clear-messages', () => {
  writeJSON(MESSAGES_FILE, []);
  return true;
});

// Settings handlers
ipcMain.handle('get-settings', () => {
  return readJSON(SETTINGS_FILE, { theme: 'light' });
});

ipcMain.handle('save-settings', (event, settings) => {
  writeJSON(SETTINGS_FILE, settings);
  if (mainWindow) {
    const isDark = settings.theme === 'dark';
    mainWindow.setBackgroundColor(isDark ? '#1e1e1e' : '#f5f5f7');
  }
  return true;
});

// Media handlers
ipcMain.handle('select-file', async (event, filters) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: filters || [
      { name: '媒体文件', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'mp4', 'webm', 'ogg', 'avi'] }
    ]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('copy-media-file', (event, sourcePath, journalId) => {
  const mediaDir = path.join(JOURNALS_DIR, journalId, 'media');
  if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });
  const ext = path.extname(sourcePath);
  const basename = generateId() + ext;
  const destPath = path.join(mediaDir, basename);
  fs.copyFileSync(sourcePath, destPath);
  return 'media/' + basename;
});

ipcMain.handle('get-journal-path', (event, journalId) => {
  return path.join(JOURNALS_DIR, journalId);
});

// Search handler
ipcMain.handle('search-entries', (event, query) => {
  const results = [];
  if (!query || !query.trim()) return results;
  const q = query.toLowerCase();

  if (fs.existsSync(JOURNALS_DIR)) {
    const dirs = fs.readdirSync(JOURNALS_DIR);
    for (const dir of dirs) {
      const metaPath = path.join(JOURNALS_DIR, dir, 'meta.json');
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        const journalPath = path.join(JOURNALS_DIR, dir);
        const files = fs.readdirSync(journalPath).filter(f => f.endsWith('.md'));
        for (const file of files) {
          const content = fs.readFileSync(path.join(journalPath, file), 'utf-8');
          if (content.toLowerCase().includes(q)) {
            const lines = content.split('\n');
            const title = lines[0] || '无标题';
            const dateStr = lines[1] || '';
            const bodyStart = content.indexOf('\n', content.indexOf('\n') + 1) + 1;
            const body = content.substring(bodyStart);
            const plainText = body.replace(/[#*`>\[\]()!_~\-]/g, '');
            const idx = plainText.toLowerCase().indexOf(q);
            let preview = '';
            if (idx >= 0) {
              const start = Math.max(0, idx - 30);
              const end = Math.min(plainText.length, idx + query.length + 30);
              preview = (start > 0 ? '...' : '') + plainText.substring(start, end) + (end < plainText.length ? '...' : '');
            }
            results.push({
              journalId: dir,
              journalName: meta.name,
              journalColor: meta.color,
              entryId: file.replace('.md', ''),
              title,
              date: dateStr,
              preview
            });
          }
        }
      }
    }
  }

  results.sort((a, b) => b.date.localeCompare(a.date));
  return results;
});

// Import/Export handlers
ipcMain.handle('export-journals', async (event, journalIds) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'output.zip',
    filters: [{ name: 'ZIP文件', extensions: ['zip'] }]
  });
  if (result.canceled) return null;

  const zip = new JSZip();
  for (const journalId of journalIds) {
    const journalPath = path.join(JOURNALS_DIR, journalId);
    if (!fs.existsSync(journalPath)) continue;
    const meta = JSON.parse(fs.readFileSync(path.join(journalPath, 'meta.json'), 'utf-8'));
    const folder = zip.folder(meta.name);
    folder.file('title.txt', meta.name);
    const files = fs.readdirSync(journalPath).filter(f => f.endsWith('.md'));
    for (const file of files) {
      folder.file(file, fs.readFileSync(path.join(journalPath, file), 'utf-8'));
    }
    const mediaPath = path.join(journalPath, 'media');
    if (fs.existsSync(mediaPath)) {
      const mediaFiles = fs.readdirSync(mediaPath);
      for (const mf of mediaFiles) {
        folder.file('media/' + mf, fs.readFileSync(path.join(mediaPath, mf)));
      }
    }
  }

  const content = await zip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(result.filePath, content);
  return result.filePath;
});

ipcMain.handle('import-journals', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'ZIP文件', extensions: ['zip'] }]
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const data = fs.readFileSync(result.filePaths[0]);
  const zip = await JSZip.loadAsync(data);
  const imported = [];

  const folders = new Set();
  zip.forEach((relativePath) => {
    const parts = relativePath.split('/');
    if (parts.length > 1) folders.add(parts[0]);
  });

  for (const folderName of folders) {
    const id = generateId();
    const journalPath = path.join(JOURNALS_DIR, id);
    fs.mkdirSync(journalPath, { recursive: true });
    fs.mkdirSync(path.join(journalPath, 'media'), { recursive: true });

    let title = folderName;
    const titleFile = zip.file(folderName + '/title.txt');
    if (titleFile) {
      title = await titleFile.async('text');
    }

    const meta = { name: title, color: getRandomColor(), created: new Date().toISOString() };
    writeJSON(path.join(journalPath, 'meta.json'), meta);

    zip.forEach(async (relativePath, file) => {
      if (!relativePath.startsWith(folderName + '/') || relativePath === folderName + '/') return;
      const fileName = relativePath.substring(folderName.length + 1);
      if (fileName === 'title.txt') return;
      if (file.dir) return;

      const content = await file.async('nodebuffer');
      const destPath = path.join(journalPath, fileName);
      const destDir = path.dirname(destPath);
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      fs.writeFileSync(destPath, content);
    });

    imported.push({ id, ...meta });
  }

  return imported;
});

function getRandomColor() {
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Internet time
ipcMain.handle('get-internet-time', () => {
  return new Promise((resolve) => {
    const req = https.get('https://worldtimeapi.org/api/timezone/Etc/UTC', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json.datetime);
        } catch (e) {
          resolve(new Date().toISOString());
        }
      });
    });
    req.on('error', () => resolve(new Date().toISOString()));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(new Date().toISOString());
    });
  });
});

// Check special days on startup
async function checkSpecialDays() {
  try {
    // Get internet time
    let now = new Date();
    try {
      const timeStr = await new Promise((resolve) => {
        const req = https.get('https://worldtimeapi.org/api/timezone/Etc/UTC', (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              const json = JSON.parse(data);
              resolve(json.datetime);
            } catch (e) {
              resolve(new Date().toISOString());
            }
          });
        });
        req.on('error', () => resolve(new Date().toISOString()));
        req.setTimeout(5000, () => {
          req.destroy();
          resolve(new Date().toISOString());
        });
      });
      now = new Date(timeStr);
    } catch (e) {
      console.log('Using local time');
    }
    const today = (now.getMonth() + 1).toString().padStart(2, '0') + '-' + now.getDate().toString().padStart(2, '0');

    const specialDays = readJSON(SPECIAL_DAYS_FILE, []);
    const messages = readJSON(MESSAGES_FILE, []);

    for (const day of specialDays) {
      const dayMonth = day.date.substring(5);
      if (dayMonth === today) {
        const existing = messages.find(m => m.type === 'special-day' && m.relatedDate === day.date && new Date(m.date).toDateString() === now.toDateString());
        if (!existing) {
          const msg = {
            id: generateId(),
            type: 'special-day',
            title: '特殊日子提醒',
            content: `今天是：${day.title}`,
            relatedDate: day.date,
            date: now.toISOString(),
            read: false
          };
          messages.unshift(msg);

          if (Notification.isSupported()) {
            new Notification({
              title: '特殊日子提醒',
              body: `今天是：${day.title}`
            }).show();
          }
        }
      }
    }

    writeJSON(MESSAGES_FILE, messages);
  } catch (e) {
    console.error('Error checking special days:', e);
  }
}

app.whenReady().then(async () => {
  ensureDirectories();
  createWindow();
  await checkSpecialDays();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
