const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9', '#F1948A', '#82E0AA', '#F0B27A', '#AED6F1', '#D7BDE2'];

const App = {
  state: {
    journals: [],
    currentJournal: null,
    currentEntry: null,
    journalPath: null,
    entries: [],
    settings: { theme: 'light' },
    calendarData: { entryMap: {}, journals: [] },
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    currentView: 'welcome',
    previousView: 'welcome'
  },

  async init() {
    await this.loadSettings();
    await this.loadJournals();
    this.bindEvents();
    this.applyTheme();
    this.initSystemThemeDetection();
    this.initWindowControls();

    window.api.onNavigate((view) => {
      if (view === 'calendar') this.showCalendar();
      else if (view === 'messages') this.showMessages();
      else if (view === 'settings') this.showSettings();
    });

    await this.updateMessageBadge();
    this.showToast('欢迎使用日记');
  },

  initSystemThemeDetection() {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      if (this.state.settings.theme === 'system') {
        document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      }
    };
    mediaQuery.addEventListener('change', handleChange);

    if (this.state.settings.theme === 'system') {
      document.documentElement.setAttribute('data-theme', mediaQuery.matches ? 'dark' : 'light');
    }
  },

  async initWindowControls() {
    const btnMinimize = document.getElementById('btn-minimize');
    const btnMaximize = document.getElementById('btn-maximize');
    const btnClose = document.getElementById('btn-close');

    if (btnMinimize) {
      btnMinimize.addEventListener('click', () => {
        window.api.windowMinimize();
      });
    }

    if (btnMaximize) {
      btnMaximize.addEventListener('click', async () => {
        await window.api.windowMaximize();
        const isMaximized = await window.api.windowIsMaximized();
        btnMaximize.innerHTML = isMaximized
          ? '<svg width="12" height="12" viewBox="0 0 12 12"><rect x="1" y="3" width="8" height="7" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/><polyline points="3,3 3,1 11,1 11,9 9,9" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>'
          : '<svg width="12" height="12" viewBox="0 0 12 12"><rect x="1" y="1" width="10" height="10" rx="1" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>';
      });
    }

    if (btnClose) {
      btnClose.addEventListener('click', () => {
        window.api.windowClose();
      });
    }

    const isMaximized = await window.api.windowIsMaximized();
    if (btnMaximize && isMaximized) {
      btnMaximize.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12"><rect x="1" y="3" width="8" height="7" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/><polyline points="3,3 3,1 11,1 11,9 9,9" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>';
    }
  },

  applyTheme() {
    const theme = this.state.settings.theme;
    if (theme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === theme);
    });
  },

  async loadSettings() {
    this.state.settings = await window.api.getSettings();
  },

  async saveSettings() {
    await window.api.saveSettings(this.state.settings);
  },

  async loadJournals() {
    this.state.journals = await window.api.getJournals();
    this.renderJournalList();
  },

  renderJournalList() {
    const list = document.getElementById('journal-list');
    if (this.state.journals.length === 0) {
      list.innerHTML = '<div class="messages-empty" style="padding:40px 20px"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg><p style="font-size:13px">暂无日记本</p></div>';
      return;
    }
    list.innerHTML = this.state.journals.map(j => `
      <div class="journal-item${this.state.currentJournal?.id === j.id ? ' active' : ''}" data-id="${j.id}">
        <div class="journal-color" style="background:${j.color}"></div>
        <span class="journal-name">${this.escapeHtml(j.name)}</span>
        <div class="journal-actions">
          <button class="journal-action" data-action="edit" data-id="${j.id}" title="编辑">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="journal-action" data-action="delete" data-id="${j.id}" title="删除">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        </div>
      </div>
    `).join('');
  },

  async createJournal() {
    this.showModal('添加日记本', `
      <input type="text" class="modal-input" id="journal-name-input" placeholder="输入日记本名称..." autofocus>
      <label style="font-size:13px;color:var(--text-secondary);margin-bottom:8px;display:block">选择颜色</label>
      <div class="color-picker" id="color-picker">
        ${COLORS.map((c, i) => `<div class="color-option${i === 0 ? ' selected' : ''}" style="background:${c}" data-color="${c}"></div>`).join('')}
      </div>
    `, [
      { text: '取消', class: 'btn-secondary', action: 'close' },
      { text: '创建', class: 'btn-primary', action: 'confirm' }
    ]);

    const picker = document.getElementById('color-picker');
    let selectedColor = COLORS[0];
    picker.addEventListener('click', (e) => {
      const opt = e.target.closest('.color-option');
      if (!opt) return;
      picker.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedColor = opt.dataset.color;
    });

    this.waitForModalConfirm(async () => {
      const name = document.getElementById('journal-name-input').value.trim();
      if (!name) { this.showToast('请输入名称'); return false; }
      const journal = await window.api.createJournal(name, selectedColor);
      this.state.journals.push(journal);
      this.renderJournalList();
      this.selectJournal(journal.id);
      this.showToast('日记本已创建');
      return true;
    });
  },

  async editJournal(id) {
    const journal = this.state.journals.find(j => j.id === id);
    if (!journal) return;

    this.showModal('编辑日记本', `
      <input type="text" class="modal-input" id="journal-name-input" value="${this.escapeHtml(journal.name)}" autofocus>
      <label style="font-size:13px;color:var(--text-secondary);margin-bottom:8px;display:block">选择颜色</label>
      <div class="color-picker" id="color-picker">
        ${COLORS.map(c => `<div class="color-option${c === journal.color ? ' selected' : ''}" style="background:${c}" data-color="${c}"></div>`).join('')}
      </div>
    `, [
      { text: '取消', class: 'btn-secondary', action: 'close' },
      { text: '保存', class: 'btn-primary', action: 'confirm' }
    ]);

    const picker = document.getElementById('color-picker');
    let selectedColor = journal.color;
    picker.addEventListener('click', (e) => {
      const opt = e.target.closest('.color-option');
      if (!opt) return;
      picker.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedColor = opt.dataset.color;
    });

    this.waitForModalConfirm(async () => {
      const name = document.getElementById('journal-name-input').value.trim();
      if (!name) { this.showToast('请输入名称'); return false; }
      const updated = await window.api.updateJournal(id, { name, color: selectedColor });
      const idx = this.state.journals.findIndex(j => j.id === id);
      if (idx >= 0) this.state.journals[idx] = { ...this.state.journals[idx], ...updated };
      if (this.state.currentJournal?.id === id) {
        this.state.currentJournal = { ...this.state.currentJournal, name, color: selectedColor };
      }
      this.renderJournalList();
      if (this.state.currentView === 'entries') this.renderEntries();
      this.showToast('已保存');
      return true;
    });
  },

  async deleteJournal(id) {
    const ok = await this.showConfirm('确定删除此日记本及其所有日记吗？');
    if (!ok) return;
    await window.api.deleteJournal(id);
    this.state.journals = this.state.journals.filter(j => j.id !== id);
    if (this.state.currentJournal?.id === id) {
      this.state.currentJournal = null;
      this.showView('welcome');
    }
    this.renderJournalList();
    this.showToast('已删除');
  },

  async selectJournal(id) {
    this.state.currentJournal = this.state.journals.find(j => j.id === id);
    this.state.journalPath = await window.api.getJournalPath(id);
    this.renderJournalList();
    await this.loadEntries();
    this.showView('entries');
  },

  async loadEntries() {
    if (!this.state.currentJournal) return;
    this.state.entries = await window.api.getEntries(this.state.currentJournal.id);
    this.renderEntries();
  },

  renderEntries() {
    const title = document.getElementById('entries-title');
    const list = document.getElementById('entries-list');
    title.textContent = this.state.currentJournal?.name || '日记列表';

    if (this.state.entries.length === 0) {
      list.innerHTML = '<div class="messages-empty" style="padding:60px 20px"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg><p style="font-size:13px;color:var(--text-tertiary)">暂无日记，点击上方按钮添加</p></div>';
      return;
    }

    list.innerHTML = this.state.entries.map(e => `
      <div class="entry-item" data-id="${e.id}">
        <div class="entry-color-bar" style="background:${this.state.currentJournal.color}"></div>
        <div class="entry-info">
          <div class="entry-title">${this.escapeHtml(e.title)}</div>
          <div class="entry-preview">${this.escapeHtml(e.preview)}</div>
        </div>
        <div class="entry-date">${e.date}</div>
      </div>
    `).join('');
  },

  async openEntry(entryId) {
    if (!this.state.currentJournal) return;
    const entry = await window.api.getEntry(this.state.currentJournal.id, entryId);
    if (!entry) return;
    this.state.currentEntry = { id: entryId, ...entry };
    this.state.journalPath = await window.api.getJournalPath(this.state.currentJournal.id);
    document.getElementById('editor-title').value = entry.title;
    const textarea = document.getElementById('editor-body');
    textarea.value = entry.content;
    this.updatePreview();
    this.showView('editor');
  },

  updatePreview() {
    const textarea = document.getElementById('editor-body');
    const preview = document.getElementById('editor-preview');
    preview.innerHTML = this.renderMarkdown(textarea.value);
  },

  renderMarkdown(text) {
    if (!text) return '';
    let html = text;

    html = this.resolveMediaPaths(html);

    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');
    html = html.replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>');
    html = html.replace(/^\- (.*$)/gm, '<li>$1</li>');
    html = html.replace(/^\* (.*$)/gm, '<li>$1</li>');
    html = html.replace(/^\d+\. (.*$)/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
    html = html.replace(/^---$/gm, '<hr>');
    html = html.replace(/^\*\*\*$/gm, '<hr>');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');
    html = '<p>' + html + '</p>';
    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p>(<h[1-6]>)/g, '$1');
    html = html.replace(/(<\/h[1-6]>)<\/p>/g, '$1');
    html = html.replace(/<p>(<blockquote>)/g, '$1');
    html = html.replace(/(<\/blockquote>)<\/p>/g, '$1');
    html = html.replace(/<p>(<ul>)/g, '$1');
    html = html.replace(/(<\/ul>)<\/p>/g, '$1');
    html = html.replace(/<p>(<pre>)/g, '$1');
    html = html.replace(/(<\/pre>)<\/p>/g, '$1');
    html = html.replace(/<p>(<hr>)/g, '$1');
    html = html.replace(/(<hr>)<\/p>/g, '$1');

    return html;
  },

  resolveMediaPaths(text) {
    if (!this.state.currentJournal || !this.state.journalPath) return text;
    const basePath = this.state.journalPath.replace(/\\/g, '/');
    return text.replace(/src="media\//g, `src="file:///${basePath}/media/`);
  },

  prepareContentForSave(text) {
    if (!this.state.journalPath) return text;
    const basePath = this.state.journalPath.replace(/\\/g, '/');
    const regex = new RegExp(`src="file:///${basePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/media/`, 'g');
    return text.replace(regex, 'src="media/');
  },

  async createEntry() {
    if (!this.state.currentJournal) return;

    this.showModal('添加日记', `
      <input type="text" class="modal-input" id="entry-title-input" placeholder="输入日记标题..." autofocus>
    `, [
      { text: '取消', class: 'btn-secondary', action: 'close' },
      { text: '创建', class: 'btn-primary', action: 'confirm' }
    ]);

    this.waitForModalConfirm(async () => {
      const title = document.getElementById('entry-title-input').value.trim();
      if (!title) { this.showToast('请输入标题'); return false; }
      const result = await window.api.saveEntry(this.state.currentJournal.id, null, title, '');
      this.state.currentEntry = { id: result.id, title, date: result.date, content: '' };
      document.getElementById('editor-title').value = title;
      document.getElementById('editor-body').value = '';
      document.getElementById('editor-preview').innerHTML = '';
      this.showView('editor');
      await this.loadEntries();
      this.showToast('日记已创建');
      return true;
    });
  },

  async saveEntry() {
    if (!this.state.currentJournal || !this.state.currentEntry) return;
    const title = document.getElementById('editor-title').value.trim() || '无标题';
    const textarea = document.getElementById('editor-body');
    const content = this.prepareContentForSave(textarea.value);
    await window.api.saveEntry(this.state.currentJournal.id, this.state.currentEntry.id, title, content);
    this.showToast('已保存');
    await this.loadEntries();
  },

  async deleteEntry() {
    if (!this.state.currentJournal || !this.state.currentEntry) return;
    const ok = await this.showConfirm('确定删除此日记吗？');
    if (!ok) return;
    await window.api.deleteEntry(this.state.currentJournal.id, this.state.currentEntry.id);
    this.state.currentEntry = null;
    this.showView('entries');
    await this.loadEntries();
    this.showToast('已删除');
  },

  insertMarkdown(before, after) {
    const textarea = document.getElementById('editor-body');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const newText = text.substring(0, start) + before + selected + after + text.substring(end);
    textarea.value = newText;
    textarea.focus();
    textarea.selectionStart = start + before.length;
    textarea.selectionEnd = start + before.length + selected.length;
    this.updatePreview();
  },

  insertAtLineStart(prefix) {
    const textarea = document.getElementById('editor-body');
    const start = textarea.selectionStart;
    const text = textarea.value;
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    textarea.value = text.substring(0, lineStart) + prefix + text.substring(lineStart);
    textarea.focus();
    textarea.selectionStart = textarea.selectionEnd = start + prefix.length;
    this.updatePreview();
  },

  async insertImage() {
    const filePath = await window.api.selectFile([
      { name: '图片', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'] }
    ]);
    if (!filePath) return;
    const relativePath = await window.api.copyMediaFile(filePath, this.state.currentJournal.id);
    const basePath = this.state.journalPath.replace(/\\/g, '/');
    const md = `![图片](file:///${basePath}/${relativePath})`;
    const textarea = document.getElementById('editor-body');
    const pos = textarea.selectionStart;
    textarea.value = textarea.value.substring(0, pos) + md + textarea.value.substring(pos);
    this.updatePreview();
  },

  async insertVideo() {
    const filePath = await window.api.selectFile([
      { name: '视频', extensions: ['mp4', 'webm', 'ogg', 'avi'] }
    ]);
    if (!filePath) return;
    const relativePath = await window.api.copyMediaFile(filePath, this.state.currentJournal.id);
    const basePath = this.state.journalPath.replace(/\\/g, '/');
    const md = `<video controls src="file:///${basePath}/${relativePath}" style="max-width:100%"></video>`;
    const textarea = document.getElementById('editor-body');
    const pos = textarea.selectionStart;
    textarea.value = textarea.value.substring(0, pos) + md + textarea.value.substring(pos);
    this.updatePreview();
  },

  async showCalendar() {
    this.showView('calendar');
    const data = await window.api.getAllEntries();
    this.state.calendarData = data;
    this.initCalendarSelectors();
    this.renderCalendar();
  },

  initCalendarSelectors() {
    const yearDropdown = document.getElementById('cal-year-dropdown');
    const monthDropdown = document.getElementById('cal-month-dropdown');
    const yearDisplay = document.getElementById('cal-year-display');
    const monthDisplay = document.getElementById('cal-month-display');
    const currentYear = new Date().getFullYear();

    yearDropdown.innerHTML = '';
    for (let y = currentYear - 50; y <= currentYear + 50; y++) {
      const opt = document.createElement('div');
      opt.className = 'custom-select-option' + (y === this.state.calYear ? ' selected' : '');
      opt.textContent = y;
      opt.dataset.value = y;
      yearDropdown.appendChild(opt);
    }
    yearDisplay.textContent = this.state.calYear;

    monthDropdown.innerHTML = '';
    for (let m = 1; m <= 12; m++) {
      const opt = document.createElement('div');
      opt.className = 'custom-select-option' + (m === this.state.calMonth + 1 ? ' selected' : '');
      opt.textContent = m;
      opt.dataset.value = m;
      monthDropdown.appendChild(opt);
    }
    monthDisplay.textContent = this.state.calMonth + 1;
  },

  toggleDropdown(id) {
    const dropdown = document.getElementById(id);
    const trigger = document.getElementById(id.replace('-dropdown', '-trigger'));
    const isOpen = !dropdown.classList.contains('hidden');

    document.querySelectorAll('.custom-select-dropdown').forEach(d => {
      d.classList.add('hidden');
      const t = document.getElementById(d.id.replace('-dropdown', '-trigger'));
      if (t) t.classList.remove('active');
    });

    if (!isOpen) {
      dropdown.classList.remove('hidden');
      trigger.classList.add('active');
      const selected = dropdown.querySelector('.selected');
      if (selected) {
        dropdown.scrollTop = selected.offsetTop - dropdown.offsetTop - dropdown.clientHeight / 2 + selected.clientHeight / 2;
      }
    }
  },

  selectDropdownOption(dropdownId, value) {
    const dropdown = document.getElementById(dropdownId);
    const display = document.getElementById(dropdownId.replace('-dropdown', '-display'));

    dropdown.querySelectorAll('.custom-select-option').forEach(opt => {
      opt.classList.toggle('selected', parseInt(opt.dataset.value) === value);
    });

    display.textContent = value;
    dropdown.classList.add('hidden');
    const trigger = document.getElementById(dropdownId.replace('-dropdown', '-trigger'));
    if (trigger) trigger.classList.remove('active');

    if (dropdownId === 'cal-year-dropdown') {
      this.state.calYear = value;
    } else {
      this.state.calMonth = value - 1;
    }
    this.renderCalendar();
  },

  renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const year = this.state.calYear;
    const month = this.state.calMonth;

    document.getElementById('cal-year-display').textContent = year;
    document.getElementById('cal-month-display').textContent = month + 1;

    document.querySelectorAll('#cal-year-dropdown .custom-select-option').forEach(opt => {
      opt.classList.toggle('selected', parseInt(opt.dataset.value) === year);
    });
    document.querySelectorAll('#cal-month-dropdown .custom-select-option').forEach(opt => {
      opt.classList.toggle('selected', parseInt(opt.dataset.value) === month + 1);
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const today = new Date();
    const todayStr = this.formatDate(today);

    let html = '';

    for (let i = firstDay - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const date = new Date(year, month - 1, day);
      const dateStr = this.formatDate(date);
      html += this.renderCalendarDay(day, dateStr, true, todayStr);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateStr = this.formatDate(date);
      html += this.renderCalendarDay(day, dateStr, false, todayStr);
    }

    const totalCells = firstDay + daysInMonth;
    const remaining = (7 - (totalCells % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const date = new Date(year, month + 1, day);
      const dateStr = this.formatDate(date);
      html += this.renderCalendarDay(day, dateStr, true, todayStr);
    }

    grid.innerHTML = html;
    this.renderCalendarLegend();
  },

  renderCalendarDay(day, dateStr, isOtherMonth, todayStr) {
    const entries = this.state.calendarData.entryMap[dateStr] || [];
    const isToday = dateStr === todayStr;
    const hasEntries = entries.length > 0;

    let classes = 'calendar-day';
    if (isOtherMonth) classes += ' other-month';
    if (isToday) classes += ' today';
    if (hasEntries) classes += ' has-entries';

    let colorBg = '';
    let dots = '';

    if (entries.length === 1) {
      colorBg = `<div class="day-color" style="background:${entries[0].journalColor}"></div>`;
    } else if (entries.length > 1) {
      const uniqueColors = [...new Set(entries.map(e => e.journalColor))];
      dots = '<div class="day-dots">' + uniqueColors.map(c => `<div class="day-dot" style="background:${c}"></div>`).join('') + '</div>';
    }

    return `<div class="${classes}" data-date="${dateStr}">
      ${colorBg}
      <span class="day-number">${day}</span>
      ${dots}
    </div>`;
  },

  renderCalendarLegend() {
    const legend = document.getElementById('calendar-legend');
    const journals = this.state.calendarData.journals;
    if (journals.length === 0) {
      legend.innerHTML = '<span style="font-size:12px;color:var(--text-tertiary)">暂无日记本</span>';
      return;
    }
    legend.innerHTML = journals.map(j => `
      <div class="legend-item">
        <div class="legend-color" style="background:${j.color}"></div>
        <span>${this.escapeHtml(j.name)}</span>
      </div>
    `).join('');
  },

  async showCalendarDetail(dateStr) {
    const entries = this.state.calendarData.entryMap[dateStr] || [];
    const title = document.getElementById('cal-detail-title');
    const container = document.getElementById('cal-detail-entries');

    document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected'));
    const dayEl = document.querySelector(`.calendar-day[data-date="${dateStr}"]`);
    if (dayEl) dayEl.classList.add('selected');

    title.textContent = dateStr + (entries.length > 0 ? ` (${entries.length}篇日记)` : '');

    if (entries.length === 0) {
      container.innerHTML = '<p style="font-size:13px;color:var(--text-tertiary);padding:12px 0">此日期没有日记</p>';
      return;
    }

    container.innerHTML = entries.map(e => `
      <div class="cal-entry-item" data-journal-id="${e.journalId}" data-entry-id="${e.entryId}">
        <div class="cal-entry-color" style="background:${e.journalColor}"></div>
        <span class="cal-entry-title">${this.escapeHtml(e.title)}</span>
        <span class="cal-entry-journal">${this.escapeHtml(e.journalName)}</span>
      </div>
    `).join('');
  },

  async search(query) {
    if (!query.trim()) return;
    const results = await window.api.searchEntries(query);
    this.showView('search');
    document.getElementById('search-count').textContent = `找到 ${results.length} 条结果`;

    const container = document.getElementById('search-results');
    if (results.length === 0) {
      container.innerHTML = '<div class="messages-empty" style="padding:60px 20px"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><p>未找到相关日记</p></div>';
      return;
    }

    container.innerHTML = results.map(r => {
      const preview = this.highlightText(r.preview, query);
      return `<div class="search-item" data-journal-id="${r.journalId}" data-entry-id="${r.entryId}">
        <div class="search-item-color" style="background:${r.journalColor}"></div>
        <div class="search-item-info">
          <div class="search-item-title">${this.escapeHtml(r.title)}</div>
          <div class="search-item-preview">${preview}</div>
          <div class="search-item-meta">
            <div class="search-item-journal">
              <div class="search-item-dot" style="background:${r.journalColor}"></div>
              ${this.escapeHtml(r.journalName)}
            </div>
            <span>${r.date}</span>
          </div>
        </div>
      </div>`;
    }).join('');
  },

  highlightText(text, query) {
    if (!query) return this.escapeHtml(text);
    const escaped = this.escapeHtml(text);
    const regex = new RegExp(`(${this.escapeRegex(query)})`, 'gi');
    return escaped.replace(regex, '<mark>$1</mark>');
  },

  escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  },

  async showMessages() {
    this.showView('messages');
    const messages = await window.api.getMessages();
    const container = document.getElementById('messages-list');

    if (messages.length === 0) {
      container.innerHTML = '<div class="messages-empty"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg><p>暂无消息</p></div>';
      return;
    }

    container.innerHTML = messages.map(m => `
      <div class="message-item${m.read ? '' : ' unread'}" data-id="${m.id}">
        <div class="message-icon ${m.type}">
          ${m.type === 'special-day' ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'}
        </div>
        <div class="message-info">
          <div class="message-title">${this.escapeHtml(m.title)}</div>
          <div class="message-content">${this.escapeHtml(m.content)}</div>
          <div class="message-date">${new Date(m.date).toLocaleString('zh-CN')}</div>
        </div>
      </div>
    `).join('');

    for (const m of messages) {
      if (!m.read) await window.api.markMessageRead(m.id);
    }
    await this.updateMessageBadge();
  },

  async updateMessageBadge() {
    const messages = await window.api.getMessages();
    const unread = messages.filter(m => !m.read).length;
    const badge = document.getElementById('msg-badge');
    if (unread > 0) {
      badge.textContent = unread;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  },

  async showSettings() {
    if (this.state.currentView === 'settings') {
      this.showView(this.state.previousView || 'welcome');
      return;
    }
    this.state.previousView = this.state.currentView;
    this.showView('settings');
    const specialDays = await window.api.getSpecialDays();
    this.renderSpecialDays(specialDays);

    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === this.state.settings.theme);
    });
  },

  renderSpecialDays(days) {
    const list = document.getElementById('special-days-list');
    if (days.length === 0) {
      list.innerHTML = '<p style="font-size:13px;color:var(--text-tertiary);padding:8px 0">暂无特殊日子</p>';
      return;
    }
    list.innerHTML = days.map(d => `
      <div class="special-day-item">
        <div class="special-day-info">
          <span class="special-day-date">${d.date.substring(5)}</span>
          <span class="special-day-title">${this.escapeHtml(d.title)}</span>
        </div>
        <button class="special-day-delete" data-id="${d.id}" title="删除">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `).join('');
  },

  async addSpecialDay() {
    this.showModal('添加特殊日子', `
      <input type="date" class="modal-input" id="special-date-input">
      <input type="text" class="modal-input" id="special-title-input" placeholder="描述（如：朋友生日）">
    `, [
      { text: '取消', class: 'btn-secondary', action: 'close' },
      { text: '添加', class: 'btn-primary', action: 'confirm' }
    ]);

    this.waitForModalConfirm(async () => {
      const date = document.getElementById('special-date-input').value;
      const title = document.getElementById('special-title-input').value.trim();
      if (!date || !title) { this.showToast('请填写完整信息'); return false; }
      await window.api.addSpecialDay({ date, title });
      this.showToast('已添加');
      const days = await window.api.getSpecialDays();
      this.renderSpecialDays(days);
      return true;
    });
  },

  async deleteSpecialDay(id) {
    await window.api.deleteSpecialDay(id);
    const days = await window.api.getSpecialDays();
    this.renderSpecialDays(days);
    this.showToast('已删除');
  },

  async toggleTheme(theme) {
    this.state.settings.theme = theme;
    await this.saveSettings();
    this.applyTheme();
  },

  async exportJournals() {
    const overlay = document.getElementById('export-overlay');
    const body = document.getElementById('export-body');

    body.innerHTML = `
      <div class="export-journal-list">
        ${this.state.journals.map(j => `
          <label class="export-journal-item" data-id="${j.id}">
            <input type="checkbox" value="${j.id}">
            <div class="journal-color" style="background:${j.color}"></div>
            <span>${this.escapeHtml(j.name)}</span>
          </label>
        `).join('')}
      </div>
    `;

    if (this.state.journals.length === 0) {
      body.innerHTML = '<p style="text-align:center;color:var(--text-tertiary);padding:20px">暂无日记本可导出</p>';
    }

    overlay.classList.remove('hidden');

    body.addEventListener('change', (e) => {
      if (e.target.type === 'checkbox') {
        e.target.closest('.export-journal-item').classList.toggle('selected', e.target.checked);
      }
    });
  },

  async confirmExport() {
    const checkboxes = document.querySelectorAll('#export-body input[type="checkbox"]:checked');
    const ids = Array.from(checkboxes).map(cb => cb.value);
    if (ids.length === 0) { this.showToast('请选择要导出的日记本'); return; }
    document.getElementById('export-overlay').classList.add('hidden');
    const result = await window.api.exportJournals(ids);
    if (result) this.showToast('导出成功: ' + result);
  },

  async importJournals() {
    const imported = await window.api.importJournals();
    if (imported) {
      await this.loadJournals();
      this.showToast(`成功导入 ${imported.length} 个日记本`);
    }
  },

  showView(viewName) {
    this.state.currentView = viewName;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const view = document.getElementById('view-' + viewName);
    if (view) view.classList.add('active');

    document.querySelectorAll('.toolbar-btn').forEach(btn => btn.classList.remove('active'));
    if (viewName === 'calendar') document.getElementById('btn-calendar').classList.add('active');
    else if (viewName === 'messages') document.getElementById('btn-messages').classList.add('active');
    else if (viewName === 'settings') document.getElementById('btn-settings').classList.add('active');
    else if (viewName === 'entries' || viewName === 'editor') document.getElementById('btn-home').classList.add('active');
  },

  showModal(title, bodyHtml, buttons) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    const footer = document.getElementById('modal-footer');
    if (this._modalHandler) {
      footer.removeEventListener('click', this._modalHandler);
      this._modalHandler = null;
    }
    footer.innerHTML = buttons.map(b =>
      `<button class="${b.class}" data-action="${b.action}">${b.text}</button>`
    ).join('');
    document.getElementById('modal-overlay').classList.remove('hidden');

    setTimeout(() => {
      const input = document.querySelector('#modal-body input');
      if (input) input.focus();
    }, 100);
  },

  hideModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  },

  waitForModalConfirm(callback) {
    const footer = document.getElementById('modal-footer');
    const handler = async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close') {
        this.hideModal();
        footer.removeEventListener('click', handler);
        this._modalHandler = null;
        return;
      }
      if (action === 'confirm') {
        const shouldClose = await callback();
        if (shouldClose !== false) {
          this.hideModal();
          footer.removeEventListener('click', handler);
          this._modalHandler = null;
        }
      }
    };
    this._modalHandler = handler;
    footer.addEventListener('click', handler);
  },

  showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-msg').textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2000);
  },

  showConfirm(message) {
    return new Promise((resolve) => {
      this.showModal('确认', `<p style="font-size:15px;line-height:1.6">${message}</p>`, [
        { text: '取消', class: 'btn-secondary', action: 'cancel' },
        { text: '确认', class: 'btn-primary', action: 'confirm' }
      ]);

      const footer = document.getElementById('modal-footer');
      const handler = (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const action = btn.dataset.action;
        footer.removeEventListener('click', handler);
        this._modalHandler = null;
        this.hideModal();
        resolve(action === 'confirm');
      };
      this._modalHandler = handler;
      footer.addEventListener('click', handler);
    });
  },

  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  bindEvents() {
    document.getElementById('journal-list').addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.dataset.action;
        const id = actionBtn.dataset.id;
        if (action === 'edit') this.editJournal(id);
        else if (action === 'delete') this.deleteJournal(id);
        return;
      }
      const item = e.target.closest('.journal-item');
      if (item) this.selectJournal(item.dataset.id);
    });

    document.getElementById('btn-add-journal').addEventListener('click', () => this.createJournal());
    document.getElementById('btn-add-entry').addEventListener('click', () => this.createEntry());

    document.getElementById('entries-list').addEventListener('click', (e) => {
      const item = e.target.closest('.entry-item');
      if (item) this.openEntry(item.dataset.id);
    });

    document.getElementById('btn-back-entries').addEventListener('click', () => {
      this.showView('entries');
    });

    document.getElementById('btn-save-entry').addEventListener('click', () => this.saveEntry());
    document.getElementById('btn-delete-entry').addEventListener('click', () => this.deleteEntry());

    document.getElementById('editor-body').addEventListener('input', () => this.updatePreview());

    document.getElementById('editor-body').addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const textarea = e.target;
        const pos = textarea.selectionStart;
        textarea.value = textarea.value.substring(0, pos) + '    ' + textarea.value.substring(pos);
        textarea.selectionStart = textarea.selectionEnd = pos + 4;
        this.updatePreview();
      }
    });

    document.getElementById('btn-bold').addEventListener('click', () => this.insertMarkdown('**', '**'));
    document.getElementById('btn-italic').addEventListener('click', () => this.insertMarkdown('*', '*'));
    document.getElementById('btn-strikethrough').addEventListener('click', () => this.insertMarkdown('~~', '~~'));
    document.getElementById('btn-heading').addEventListener('click', () => this.insertAtLineStart('# '));
    document.getElementById('btn-quote').addEventListener('click', () => this.insertAtLineStart('> '));
    document.getElementById('btn-code').addEventListener('click', () => this.insertMarkdown('`', '`'));
    document.getElementById('btn-codeblock').addEventListener('click', () => this.insertMarkdown('\n```\n', '\n```\n'));
    document.getElementById('btn-list').addEventListener('click', () => this.insertAtLineStart('- '));
    document.getElementById('btn-ordered-list').addEventListener('click', () => this.insertAtLineStart('1. '));
    document.getElementById('btn-hr').addEventListener('click', () => {
      const textarea = document.getElementById('editor-body');
      const pos = textarea.selectionStart;
      textarea.value = textarea.value.substring(0, pos) + '\n---\n' + textarea.value.substring(pos);
      this.updatePreview();
    });
    document.getElementById('btn-link').addEventListener('click', () => this.insertMarkdown('[', '](url)'));
    document.getElementById('btn-table').addEventListener('click', () => {
      const table = '\n| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n';
      const textarea = document.getElementById('editor-body');
      const pos = textarea.selectionStart;
      textarea.value = textarea.value.substring(0, pos) + table + textarea.value.substring(pos);
      this.updatePreview();
    });

    document.getElementById('btn-insert-image').addEventListener('click', () => this.insertImage());
    document.getElementById('btn-insert-video').addEventListener('click', () => this.insertVideo());

    document.getElementById('cal-prev').addEventListener('click', () => {
      this.state.calMonth--;
      if (this.state.calMonth < 0) { this.state.calMonth = 11; this.state.calYear--; }
      this.renderCalendar();
    });
    document.getElementById('cal-next').addEventListener('click', () => {
      this.state.calMonth++;
      if (this.state.calMonth > 11) { this.state.calMonth = 0; this.state.calYear++; }
      this.renderCalendar();
    });
    document.getElementById('cal-prev-year').addEventListener('click', () => {
      this.state.calYear--;
      this.renderCalendar();
    });
    document.getElementById('cal-next-year').addEventListener('click', () => {
      this.state.calYear++;
      this.renderCalendar();
    });

    document.getElementById('cal-year-trigger').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDropdown('cal-year-dropdown');
    });
    document.getElementById('cal-month-trigger').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDropdown('cal-month-dropdown');
    });

    document.getElementById('cal-year-dropdown').addEventListener('click', (e) => {
      const opt = e.target.closest('.custom-select-option');
      if (opt) {
        this.selectDropdownOption('cal-year-dropdown', parseInt(opt.dataset.value));
      }
    });
    document.getElementById('cal-month-dropdown').addEventListener('click', (e) => {
      const opt = e.target.closest('.custom-select-option');
      if (opt) {
        this.selectDropdownOption('cal-month-dropdown', parseInt(opt.dataset.value));
      }
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('.custom-select-dropdown').forEach(d => {
        d.classList.add('hidden');
        const trigger = document.getElementById(d.id.replace('-dropdown', '-trigger'));
        if (trigger) trigger.classList.remove('active');
      });
    });

    document.getElementById('cal-today').addEventListener('click', () => {
      const now = new Date();
      this.state.calYear = now.getFullYear();
      this.state.calMonth = now.getMonth();
      this.renderCalendar();
    });

    document.getElementById('calendar-grid').addEventListener('click', (e) => {
      const day = e.target.closest('.calendar-day');
      if (day) this.showCalendarDetail(day.dataset.date);
    });

    document.getElementById('cal-detail-entries').addEventListener('click', (e) => {
      const item = e.target.closest('.cal-entry-item');
      if (item) {
        const journalId = item.dataset.journalId;
        const entryId = item.dataset.entryId;
        this.state.currentJournal = this.state.journals.find(j => j.id === journalId);
        if (this.state.currentJournal) {
          this.renderJournalList();
          this.openEntry(entryId);
        }
      }
    });

    document.getElementById('search-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.search(e.target.value);
      }
    });

    document.getElementById('search-results').addEventListener('click', (e) => {
      const item = e.target.closest('.search-item');
      if (item) {
        const journalId = item.dataset.journalId;
        const entryId = item.dataset.entryId;
        this.state.currentJournal = this.state.journals.find(j => j.id === journalId);
        if (this.state.currentJournal) {
          this.renderJournalList();
          this.openEntry(entryId);
        }
      }
    });

    document.getElementById('btn-home').addEventListener('click', () => {
      if (this.state.currentJournal) this.showView('entries');
      else this.showView('welcome');
    });
    document.getElementById('btn-calendar').addEventListener('click', () => this.showCalendar());
    document.getElementById('btn-messages').addEventListener('click', () => this.showMessages());
    document.getElementById('btn-settings').addEventListener('click', () => this.showSettings());

    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.addEventListener('click', () => this.toggleTheme(btn.dataset.theme));
    });
    document.getElementById('btn-export').addEventListener('click', () => this.exportJournals());
    document.getElementById('btn-import').addEventListener('click', () => this.importJournals());
    document.getElementById('btn-add-special-day').addEventListener('click', () => this.addSpecialDay());

    document.getElementById('special-days-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.special-day-delete');
      if (btn) this.deleteSpecialDay(btn.dataset.id);
    });

    document.getElementById('export-close').addEventListener('click', () => {
      document.getElementById('export-overlay').classList.add('hidden');
    });
    document.getElementById('export-cancel').addEventListener('click', () => {
      document.getElementById('export-overlay').classList.add('hidden');
    });
    document.getElementById('export-confirm').addEventListener('click', () => this.confirmExport());

    document.getElementById('modal-close').addEventListener('click', () => this.hideModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideModal();
    });

    document.getElementById('btn-clear-messages').addEventListener('click', async () => {
      await window.api.clearMessages();
      this.showMessages();
      await this.updateMessageBadge();
      this.showToast('消息已清空');
    });

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        if (this.state.currentView === 'editor') this.saveEntry();
      }
    });

    document.getElementById('modal-body').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('modal-input')) {
        const confirmBtn = document.querySelector('#modal-footer button[data-action="confirm"]');
        if (confirmBtn) confirmBtn.click();
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
