'use strict';

(function () {
  const STORAGE_KEY = 'kpt_data_v1';

  const defaultData = {
    subjects: ['Math', 'Science', 'Reading'],
    sessions: [],
    settings: {
      weeklyGoalMinutes: 300
    }
  };

  let appData = loadData();

  const weeklyGoalMinutesInput = document.getElementById('weeklyGoalMinutesInput');
  const saveSettingsButton = document.getElementById('saveSettingsButton');

  const addSubjectForm = document.getElementById('addSubjectForm');
  const newSubjectInput = document.getElementById('newSubjectInput');
  const subjectsList = document.getElementById('subjectsList');

  const addSessionForm = document.getElementById('addSessionForm');
  const sessionDateInput = document.getElementById('sessionDateInput');
  const sessionSubjectSelect = document.getElementById('sessionSubjectSelect');
  const sessionTopicInput = document.getElementById('sessionTopicInput');
  const sessionMinutesInput = document.getElementById('sessionMinutesInput');
  const sessionScoreInput = document.getElementById('sessionScoreInput');
  const sessionStatusSelect = document.getElementById('sessionStatusSelect');
  const sessionNotesInput = document.getElementById('sessionNotesInput');

  const weeklyProgressBar = document.getElementById('weeklyProgressBar');
  const weeklyProgressLabel = document.getElementById('weeklyProgressLabel');
  const subjectCardsContainer = document.getElementById('subjectCardsContainer');

  const filterSubjectSelect = document.getElementById('filterSubjectSelect');
  const filterDateRangeSelect = document.getElementById('filterDateRangeSelect');
  const filterSearchInput = document.getElementById('filterSearchInput');
  const sessionsTableBody = document.getElementById('sessionsTableBody');

  const exportButton = document.getElementById('exportButton');
  const importButton = document.getElementById('importButton');
  const importFileInput = document.getElementById('importFileInput');
  const resetButton = document.getElementById('resetButton');
  const printButton = document.getElementById('printButton');

  initialize();

  function initialize() {
    if (!appData.settings || typeof appData.settings.weeklyGoalMinutes !== 'number') {
      appData.settings = { weeklyGoalMinutes: 300 };
    }

    weeklyGoalMinutesInput.value = String(appData.settings.weeklyGoalMinutes || 0);

    const todayIso = new Date().toISOString().slice(0, 10);
    sessionDateInput.value = todayIso;

    bindEventListeners();
    renderEverything();
  }

  function bindEventListeners() {
    saveSettingsButton.addEventListener('click', function (event) {
      event.preventDefault();
      const minutes = parseInt(weeklyGoalMinutesInput.value, 10);
      if (Number.isFinite(minutes) && minutes >= 0) {
        appData.settings.weeklyGoalMinutes = minutes;
        saveData();
        renderWeeklyProgress();
      }
    });

    addSubjectForm.addEventListener('submit', function (event) {
      event.preventDefault();
      const subjectName = newSubjectInput.value.trim();
      if (!subjectName) return;
      if (!appData.subjects.includes(subjectName)) {
        appData.subjects.push(subjectName);
        newSubjectInput.value = '';
        saveData();
        renderSubjectsAndSelects();
      }
    });

    addSessionForm.addEventListener('submit', function (event) {
      event.preventDefault();

      const sessionDateIso = sessionDateInput.value;
      const sessionSubject = sessionSubjectSelect.value;
      const sessionTopic = sessionTopicInput.value.trim();
      const sessionMinutes = parseInt(sessionMinutesInput.value, 10);
      const scoreValue = sessionScoreInput.value.trim();
      const sessionScore = scoreValue === '' ? null : Math.max(0, Math.min(100, parseInt(scoreValue, 10)));
      const sessionStatus = sessionStatusSelect.value || 'Completed';
      const sessionNotes = sessionNotesInput.value.trim();

      if (!sessionDateIso || !sessionSubject || !sessionTopic) return;
      if (!Number.isFinite(sessionMinutes) || sessionMinutes <= 0) return;

      const newSession = {
        id: generateId(),
        dateIso: sessionDateIso,
        subject: sessionSubject,
        topic: sessionTopic,
        minutes: sessionMinutes,
        score: sessionScore,
        status: sessionStatus,
        notes: sessionNotes
      };

      appData.sessions.push(newSession);

      sessionTopicInput.value = '';
      sessionMinutesInput.value = '';
      sessionScoreInput.value = '';
      sessionNotesInput.value = '';

      saveData();
      renderEverything();
    });

    filterSubjectSelect.addEventListener('change', renderSessionsTable);
    filterDateRangeSelect.addEventListener('change', renderSessionsTable);
    filterSearchInput.addEventListener('input', handleSearchInput);

    exportButton.addEventListener('click', handleExport);
    importButton.addEventListener('click', function () { importFileInput.click(); });
    importFileInput.addEventListener('change', handleImportFile);

    resetButton.addEventListener('click', handleReset);
    printButton.addEventListener('click', function () { window.print(); });
  }

  function renderEverything() {
    renderSubjectsAndSelects();
    renderWeeklyProgress();
    renderSubjectCards();
    renderSessionsTable();
  }

  function renderSubjectsAndSelects() {
    subjectsList.innerHTML = '';
    for (const subjectName of appData.subjects) {
      const li = document.createElement('li');
      li.className = 'pill';
      const span = document.createElement('span');
      span.textContent = subjectName;
      const removeButton = document.createElement('button');
      removeButton.className = 'remove';
      removeButton.textContent = '✕';
      removeButton.title = 'Remove subject';
      removeButton.addEventListener('click', function () {
        handleRemoveSubject(subjectName);
      });
      li.appendChild(span);
      li.appendChild(removeButton);
      subjectsList.appendChild(li);
    }

    sessionSubjectSelect.innerHTML = '';
    for (const subjectName of appData.subjects) {
      const option = document.createElement('option');
      option.value = subjectName;
      option.textContent = subjectName;
      sessionSubjectSelect.appendChild(option);
    }

    const allSubjectsSet = new Set([...appData.subjects, ...appData.sessions.map(s => s.subject)]);
    const allSubjects = ['All subjects', ...Array.from(allSubjectsSet)];
    filterSubjectSelect.innerHTML = '';
    for (const subjectName of allSubjects) {
      const option = document.createElement('option');
      option.value = subjectName === 'All subjects' ? '' : subjectName;
      option.textContent = subjectName;
      filterSubjectSelect.appendChild(option);
    }
  }

  function handleRemoveSubject(subjectName) {
    const hasSessions = appData.sessions.some(s => s.subject === subjectName);
    if (hasSessions) {
      const confirmed = window.confirm('This subject has logged sessions. Remove the subject from the list anyway? Existing sessions will keep their subject label.');
      if (!confirmed) return;
    }
    appData.subjects = appData.subjects.filter(s => s !== subjectName);
    saveData();
    renderSubjectsAndSelects();
    renderSubjectCards();
  }

  function renderWeeklyProgress() {
    const { startOfWeek, endOfWeek } = getCurrentWeekRange();
    const weeklyMinutes = appData.sessions
      .filter(s => isDateIsoInRange(s.dateIso, startOfWeek, endOfWeek))
      .reduce((sum, s) => sum + (Number.isFinite(s.minutes) ? s.minutes : 0), 0);

    const goal = appData.settings.weeklyGoalMinutes || 0;
    const percent = goal > 0 ? Math.min(100, Math.round((weeklyMinutes / goal) * 100)) : 0;

    weeklyProgressBar.style.width = percent + '%';
    weeklyProgressLabel.textContent = `${weeklyMinutes} / ${goal} minutes (${percent}%)`;
  }

  function renderSubjectCards() {
    subjectCardsContainer.innerHTML = '';
    const subjectsSet = new Set([...appData.subjects, ...appData.sessions.map(s => s.subject)]);
    const subjectList = Array.from(subjectsSet);

    for (const subjectName of subjectList) {
      const subjectSessions = appData.sessions.filter(s => s.subject === subjectName);
      const totalMinutes = subjectSessions.reduce((sum, s) => sum + (Number.isFinite(s.minutes) ? s.minutes : 0), 0);
      const scored = subjectSessions.filter(s => Number.isFinite(s.score));
      const avgScore = scored.length > 0 ? Math.round(scored.reduce((sum, s) => sum + s.score, 0) / scored.length) : null;

      const card = document.createElement('div');
      card.className = 'card';
      const title = document.createElement('h3');
      title.textContent = subjectName;
      const minutesEl = document.createElement('div');
      minutesEl.className = 'stat';
      minutesEl.textContent = `Total minutes: ${totalMinutes}`;
      const scoreEl = document.createElement('div');
      scoreEl.className = 'stat';
      scoreEl.textContent = `Average score: ${avgScore === null ? '—' : avgScore + '%'}`;

      card.appendChild(title);
      card.appendChild(minutesEl);
      card.appendChild(scoreEl);
      subjectCardsContainer.appendChild(card);
    }
  }

  function renderSessionsTable() {
    const selectedSubject = filterSubjectSelect.value;
    const dateRangeValue = filterDateRangeSelect.value;
    const searchQuery = filterSearchInput.value.trim().toLowerCase();

    let startDate = null;
    if (dateRangeValue === '7' || dateRangeValue === '30') {
      const days = parseInt(dateRangeValue, 10);
      const from = new Date();
      from.setHours(0, 0, 0, 0);
      from.setDate(from.getDate() - (days - 1));
      startDate = from;
    }

    const filtered = appData.sessions.filter(function (s) {
      if (selectedSubject && s.subject !== selectedSubject) return false;
      if (startDate) {
        const sDate = new Date(s.dateIso + 'T00:00:00');
        if (sDate < startDate) return false;
      }
      if (searchQuery) {
        const hay = (s.topic + ' ' + (s.notes || '')).toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    }).sort((a, b) => (a.dateIso < b.dateIso ? 1 : a.dateIso > b.dateIso ? -1 : 0));

    sessionsTableBody.innerHTML = '';

    for (const s of filtered) {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.textContent = formatDateIso(s.dateIso);

      const tdSubject = document.createElement('td');
      tdSubject.textContent = s.subject;

      const tdTopic = document.createElement('td');
      tdTopic.textContent = s.topic;

      const tdMinutes = document.createElement('td');
      tdMinutes.textContent = String(s.minutes);

      const tdScore = document.createElement('td');
      tdScore.textContent = Number.isFinite(s.score) ? s.score + '%' : '—';

      const tdStatus = document.createElement('td');
      tdStatus.textContent = s.status || '';

      const tdNotes = document.createElement('td');
      tdNotes.textContent = s.notes || '';

      const tdActions = document.createElement('td');
      const delButton = document.createElement('button');
      delButton.className = 'btn';
      delButton.textContent = 'Delete';
      delButton.addEventListener('click', function () { handleDeleteSession(s.id); });
      tdActions.appendChild(delButton);

      tr.appendChild(tdDate);
      tr.appendChild(tdSubject);
      tr.appendChild(tdTopic);
      tr.appendChild(tdMinutes);
      tr.appendChild(tdScore);
      tr.appendChild(tdStatus);
      tr.appendChild(tdNotes);
      tr.appendChild(tdActions);

      sessionsTableBody.appendChild(tr);
    }
  }

  function handleDeleteSession(sessionId) {
    const confirmed = window.confirm('Delete this session?');
    if (!confirmed) return;
    appData.sessions = appData.sessions.filter(s => s.id !== sessionId);
    saveData();
    renderEverything();
  }

  function handleSearchInput() {
    renderSessionsTable();
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kid-progress-tracker.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
        if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.sessions) || !parsed.settings) throw new Error('Invalid');
        appData = parsed;
        saveData(true);
        renderEverything();
      } catch (err) {
        window.alert('Import failed. Please select a valid JSON export.');
      } finally {
        importFileInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  function handleReset() {
    const confirmed = window.confirm('This will erase all data and reset to defaults. Continue?');
    if (!confirmed) return;
    appData = JSON.parse(JSON.stringify(defaultData));
    saveData(true);
    renderEverything();
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = JSON.parse(JSON.stringify(defaultData));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed.subjects || !Array.isArray(parsed.subjects)) parsed.subjects = [];
      if (!parsed.sessions || !Array.isArray(parsed.sessions)) parsed.sessions = [];
      if (!parsed.settings || typeof parsed.settings !== 'object') parsed.settings = { weeklyGoalMinutes: 300 };
      return parsed;
    } catch (e) {
      const fresh = JSON.parse(JSON.stringify(defaultData));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
  }

  function saveData(force) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
      if (force) {
        void 0;
      }
    } catch (e) {
      void 0;
    }
  }

  function getCurrentWeekRange() {
    const now = new Date();
    const dow = now.getDay();
    const diffToMonday = dow === 0 ? -6 : 1 - dow;
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { startOfWeek: monday, endOfWeek: sunday };
  }

  function isDateIsoInRange(dateIso, startDate, endDate) {
    const d = new Date(dateIso + 'T00:00:00');
    return d >= startDate && d <= endDate;
  }

  function formatDateIso(dateIso) {
    const [y, m, d] = dateIso.split('-');
    return `${d}/${m}/${y}`;
  }

  function generateId() {
    return 's_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
})();