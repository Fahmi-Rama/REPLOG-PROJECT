/**
 * ============================================================================
 * REPLOG — Personal Workout Journal
 * Tahap 6: Final Polish, PWA Offline Support, CRUD, Charts, Calendar, & Backup
 * ============================================================================
 */

const STORAGE_KEY = 'replog_journals_v1';

const VIEW_METADATA = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan progres latihan pribadimu',
  },
  'add-journal': {
    title: 'Catat Latihan',
    subtitle: 'Rekam sesi olahraga dan progres set secara manual',
  },
  'my-journal': {
    title: 'Jurnal Saya',
    subtitle: 'Riwayat lengkap seluruh sesi latihan dari Hari 1',
  },
  calendar: {
    title: 'Kalender Latihan',
    subtitle: 'Pantau konsistensi jadwal latihanmu setiap bulan',
  },
  statistics: {
    title: 'Statistik Latihan',
    subtitle: 'Analisis grafik mingguan, bulanan, dan progres gerakan',
  },
  'data-management': {
    title: 'Data & Backup',
    subtitle: 'Kelola penyimpanan lokal, export, dan import data JSON',
  },
};

const appState = {
  currentView: 'dashboard',
  journals: [],
  editingJournalId: null,
  formSessionType: 'workout',
  formExercises: [],
  filters: {
    search: '',
    mode: 'all',
    month: 'all',
    sort: 'asc',
  },
  chartConfig: {
    period: 'weekly',
    metric: 'reps',
  },
  calendarState: {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    selectedDate: '',
  },
  charts: {
    dashboard: null,
    statistics: null,
    activityPattern: null,
  },
  deferredInstallPrompt: null,
};

let confirmModalCallback = null;

/* ==========================================================================
   1. INITIALIZATION & PWA SERVICE WORKER
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  appState.journals = loadJournalsFromStorage();
  appState.calendarState.selectedDate = getTodayISODate();

  renderCurrentDate();
  setupNavigation();
  setupJournalForm();
  setupFilterListeners();
  setupStatisticsControls();
  setupCalendarControls();
  setupBackupControls();
  setupConfirmModal();
  setupRestTimer();
  setupPWAInstallPrompt();
  registerServiceWorker();

  resetJournalFormState();
  refreshAllViews();
  refreshLucideIcons();
});

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
        const badge = document.getElementById('pwa-status-badge');
        if (badge) {
          badge.textContent = 'Offline Ready • Auto-Save';
        }
      })
      .catch((err) => {
        console.warn('Registrasi Service Worker dilewati:', err);
      });
  });
}

function setupPWAInstallPrompt() {
  const sidebarBtn = document.getElementById('btn-install-pwa-sidebar');
  const mainBtn = document.getElementById('btn-install-pwa-main');
  const banner = document.getElementById('pwa-install-banner');

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    appState.deferredInstallPrompt = event;
    if (sidebarBtn) sidebarBtn.hidden = false;
    if (banner) banner.hidden = false;
  });

  const triggerInstall = async () => {
    if (!appState.deferredInstallPrompt) return;
    appState.deferredInstallPrompt.prompt();
    const { outcome } = await appState.deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('REPLOG berhasil dipasang ke perangkat!', 'success');
    }
    appState.deferredInstallPrompt = null;
    if (sidebarBtn) sidebarBtn.hidden = true;
    if (banner) banner.hidden = true;
  };

  if (sidebarBtn) sidebarBtn.addEventListener('click', triggerInstall);
  if (mainBtn) mainBtn.addEventListener('click', triggerInstall);

  window.addEventListener('appinstalled', () => {
    appState.deferredInstallPrompt = null;
    if (sidebarBtn) sidebarBtn.hidden = true;
    if (banner) banner.hidden = true;
  });
}

function refreshLucideIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/* ==========================================================================
   2. LOCALSTORAGE & NORMALIZATION HELPERS
   ========================================================================== */
function loadJournalsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Gagal membaca data dari LocalStorage:', error);
    return [];
  }
}

function saveJournalsToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.journals));
    updateStorageStatusIndicators();
    return true;
  } catch (error) {
    console.error('Gagal menyimpan ke LocalStorage:', error);
    showToast('Gagal menyimpan ke memori browser.', 'error');
    return false;
  }
}

function updateStorageStatusIndicators() {
  const count = appState.journals.length;
  const sidebarText = document.getElementById('storage-status-text');
  if (sidebarText) {
    sidebarText.textContent = `Tersimpan (${count} Jurnal)`;
  }

  const backupSummary = document.getElementById('backup-storage-summary');
  if (backupSummary) {
    const raw = localStorage.getItem(STORAGE_KEY) || '[]';
    const bytes = new Blob([raw]).size;
    const kb = (bytes / 1024).toFixed(2);
    backupSummary.textContent = `${count} jurnal tersimpan • Ukuran data ${kb} KB`;
  }
}

function getNextDayNumber() {
  if (appState.journals.length === 0) return 1;
  const maxDay = Math.max(...appState.journals.map((j) => Number(j.dayNumber) || 0));
  return maxDay + 1;
}

function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeJournalRecord(raw, fallbackDayNumber = 1) {
  const sessionType = raw.sessionType === 'rest' ? 'rest' : 'workout';

  const exercises =
    sessionType === 'rest'
      ? []
      : Array.isArray(raw.exercises)
      ? raw.exercises.map((ex) => {
          const mode = ex.setMode === 'detailed' ? 'detailed' : 'simple';
          const detailedSets =
            Array.isArray(ex.detailedSets) && ex.detailedSets.length > 0
              ? ex.detailedSets.map((s) => ({
                  reps: Math.max(0, Number(s.reps) || 0),
                  weight:
                    s.weight !== '' && s.weight !== null && s.weight !== undefined
                      ? Math.max(0, Number(s.weight) || 0)
                      : '',
                }))
              : [{ reps: 10, weight: '' }];

          return {
            id: ex.id || generateId('ex'),
            name: String(ex.name || 'Olahraga').trim(),
            setMode: mode,
            simpleSets: Math.max(1, Number(ex.simpleSets) || detailedSets.length || 1),
            simpleReps: Math.max(0, Number(ex.simpleReps) || 0),
            simpleWeight:
              ex.simpleWeight !== '' && ex.simpleWeight !== null && ex.simpleWeight !== undefined
                ? Math.max(0, Number(ex.simpleWeight) || 0)
                : '',
            detailedSets,
            duration: Math.max(0, Number(ex.duration) || 0),
            distance: Math.max(0, Number(ex.distance) || 0),
            note: String(ex.note || '').trim(),
          };
        })
      : [];

  return {
    id: raw.id || generateId('jrn'),
    dayNumber: Math.max(1, Number(raw.dayNumber) || fallbackDayNumber),
    sessionType,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || ''))
      ? String(raw.date)
      : getTodayISODate(),
    note: String(raw.note || '').trim(),
    exercises,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/* ==========================================================================
   3. NAVIGATION & HEADER
   ========================================================================== */
function setupNavigation() {
  document.addEventListener('click', (event) => {
    const navTrigger = event.target.closest('[data-nav]');
    if (!navTrigger) return;

    const targetView = navTrigger.getAttribute('data-nav');
    if (targetView) {
      if (targetView === 'add-journal' && appState.editingJournalId) {
        cancelEditMode(false);
      }
      navigateTo(targetView);
    }
  });
}

function navigateTo(viewName) {
  if (!VIEW_METADATA[viewName]) return;
  appState.currentView = viewName;

  document.querySelectorAll('.view-section').forEach((section) => {
    section.classList.toggle('is-active', section.id === `view-${viewName}`);
  });

  document.querySelectorAll('[data-nav]').forEach((item) => {
    if (item.classList.contains('nav-item') || item.classList.contains('bottom-nav__item') || item.classList.contains('icon-btn')) {
      item.classList.toggle('is-active', item.getAttribute('data-nav') === viewName);
    }
  });

  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');

  if (viewName === 'add-journal' && appState.editingJournalId) {
    const editingJournal = appState.journals.find((j) => j.id === appState.editingJournalId);
    if (titleEl) titleEl.textContent = `Edit Jurnal Hari ${editingJournal ? editingJournal.dayNumber : ''}`;
    if (subtitleEl) subtitleEl.textContent = 'Perbarui rincian olahraga pada sesi latihan ini';
  } else {
    if (titleEl) titleEl.textContent = VIEW_METADATA[viewName].title;
    if (subtitleEl) subtitleEl.textContent = VIEW_METADATA[viewName].subtitle;
  }

  if (viewName === 'dashboard') renderDashboard();
  if (viewName === 'my-journal') renderMyJournalView();
  if (viewName === 'calendar') renderCalendarView();
  if (viewName === 'statistics') renderStatisticsView();
  if (viewName === 'data-management') updateStorageStatusIndicators();

  window.scrollTo({ top: 0, behavior: 'smooth' });
  refreshLucideIcons();
}

function renderCurrentDate() {
  const dateDisplayEl = document.querySelector('#current-date-display span');
  if (!dateDisplayEl) return;

  const formatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  dateDisplayEl.textContent = formatted;
}

/* ==========================================================================
   4. ADD / EDIT JOURNAL FORM & DYNAMIC SET MODES
   ========================================================================== */
function createDefaultExerciseItem() {
  return {
    id: generateId('ex'),
    name: '',
    setMode: 'simple',
    simpleSets: 3,
    simpleReps: 10,
    simpleWeight: '',
    detailedSets: [
      { reps: 12, weight: '' },
      { reps: 10, weight: '' },
      { reps: 8, weight: '' },
    ],
    duration: '',
    distance: '',
    note: '',
  };
}

function resetJournalFormState() {
  appState.editingJournalId = null;
  appState.formExercises = [createDefaultExerciseItem()];
  setFormSessionType('workout');

  const dateInput = document.getElementById('journal-date');
  const noteInput = document.getElementById('journal-note');
  if (dateInput) dateInput.value = getTodayISODate();
  if (noteInput) noteInput.value = '';

  const editBanner = document.getElementById('edit-mode-banner');
  if (editBanner) editBanner.hidden = true;

  hideFormError();
  updateFormDayIndicator();
  renderFormExercises();
}

function setFormSessionType(type) {
  appState.formSessionType = type === 'rest' ? 'rest' : 'workout';
  const isRest = appState.formSessionType === 'rest';

  // Ubah status aktif pada tombol Sesi Latihan / Rest Day
  document.querySelectorAll('[data-session-type]').forEach((btn) => {
    btn.classList.toggle(
      'is-active',
      btn.getAttribute('data-session-type') === appState.formSessionType
    );
  });

  // Sembunyikan bagian input olahraga kalau sedang memilih Rest Day
  const toolbar = document.querySelector('.exercises-toolbar');
  const container = document.getElementById('exercises-container');
  const noteInput = document.getElementById('journal-note');

  if (toolbar) toolbar.hidden = isRest;
  if (container) container.hidden = isRest;

  // Ubah contoh placeholder catatan sesuai mode
  if (noteInput) {
    noteInput.placeholder = isRest
      ? 'Contoh: Istirahat total, otot masih pegal, fokus tidur & hidrasi'
      : 'Contoh: Latihan pagi di rumah, fokus tubuh bagian atas';
  }
}

function updateFormDayIndicator() {
  let dayNum = getNextDayNumber();
  let buttonLabel = `Simpan Jurnal Hari ${dayNum}`;

  if (appState.editingJournalId) {
    const target = appState.journals.find((j) => j.id === appState.editingJournalId);
    if (target) {
      dayNum = target.dayNumber;
      buttonLabel = `Perbarui Jurnal Hari ${dayNum}`;
    }
  }

  const dayBadgeEl = document.getElementById('form-day-number');
  const submitTextEl = document.getElementById('btn-submit-text');

  if (dayBadgeEl) dayBadgeEl.textContent = `Hari ${dayNum}`;
  if (submitTextEl) submitTextEl.textContent = buttonLabel;
}

function startEditJournal(journalId) {
  const target = appState.journals.find((j) => j.id === journalId);
  if (!target) return;

  appState.editingJournalId = target.id;
  setFormSessionType(target.sessionType || 'workout');
  appState.formExercises = target.exercises.map((ex) => ({
    id: ex.id || generateId('ex'),
    name: ex.name,
    setMode: ex.setMode === 'detailed' ? 'detailed' : 'simple',
    simpleSets: ex.simpleSets || 3,
    simpleReps: ex.simpleReps || 10,
    simpleWeight: ex.simpleWeight !== '' && ex.simpleWeight !== undefined ? ex.simpleWeight : '',
    detailedSets:
      Array.isArray(ex.detailedSets) && ex.detailedSets.length > 0
        ? ex.detailedSets.map((s) => ({
            reps: s.reps,
            weight: s.weight !== '' && s.weight !== undefined ? s.weight : '',
          }))
        : [{ reps: 10, weight: '' }],
    duration: ex.duration > 0 ? ex.duration : '',
    distance: ex.distance > 0 ? ex.distance : '',
    note: ex.note || '',
  }));

  const dateInput = document.getElementById('journal-date');
  const noteInput = document.getElementById('journal-note');
  if (dateInput) dateInput.value = target.date;
  if (noteInput) noteInput.value = target.note || '';

  const editBanner = document.getElementById('edit-mode-banner');
  const editBannerTitle = document.getElementById('edit-banner-title');
  if (editBanner) editBanner.hidden = false;
  if (editBannerTitle) editBannerTitle.textContent = `Mengedit Jurnal Hari ${target.dayNumber}`;

  hideFormError();
  updateFormDayIndicator();
  renderFormExercises();
  navigateTo('add-journal');
}

function cancelEditMode(redirectToList = true) {
  resetJournalFormState();
  if (redirectToList) {
    navigateTo('my-journal');
  }
}

function setupJournalForm() {
  const form = document.getElementById('journal-form');
  const addExBtn = document.getElementById('btn-add-exercise');
  const resetBtn = document.getElementById('btn-reset-form');
  const cancelEditBtn = document.getElementById('btn-cancel-edit');
  const container = document.getElementById('exercises-container');

  document.querySelectorAll('[data-session-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-session-type');
      setFormSessionType(type);
    });
  });

  if (addExBtn) {
    addExBtn.addEventListener('click', () => {
      appState.formExercises.push(createDefaultExerciseItem());
      renderFormExercises();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (appState.editingJournalId) {
        startEditJournal(appState.editingJournalId);
        showToast('Perubahan dikembalikan ke data tersimpan.', 'success');
      } else {
        resetJournalFormState();
        showToast('Form latihan telah direset.', 'success');
      }
    });
  }

  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => cancelEditMode(true));
  }

  if (container) {
    // Sinkronisasi state input secara real-time
    container.addEventListener('input', (event) => {
      const card = event.target.closest('.exercise-card');
      if (!card) return;
      const exIndex = Number(card.dataset.exIndex);
      const ex = appState.formExercises[exIndex];
      if (!ex) return;

      const field = event.target.dataset.field;
      if (field === 'name') ex.name = event.target.value;
      if (field === 'simpleSets') ex.simpleSets = event.target.value;
      if (field === 'simpleReps') ex.simpleReps = event.target.value;
      if (field === 'simpleWeight') ex.simpleWeight = event.target.value;
      if (field === 'duration') ex.duration = event.target.value;
      if (field === 'distance') ex.distance = event.target.value;
      if (field === 'note') ex.note = event.target.value;

      if (field === 'detailedReps') {
        const setIndex = Number(event.target.dataset.setIndex);
        if (ex.detailedSets[setIndex]) {
          ex.detailedSets[setIndex].reps = event.target.value;
        }
      }

      if (field === 'detailedWeight') {
        const setIndex = Number(event.target.dataset.setIndex);
        if (ex.detailedSets[setIndex]) {
          ex.detailedSets[setIndex].weight = event.target.value;
        }
      }
    });

    // Penanganan tombol di dalam kartu olahraga (hapus olahraga, ganti mode, tambah/hapus set)
    container.addEventListener('click', (event) => {
      const actionBtn = event.target.closest('[data-action]');
      if (!actionBtn) return;

      const card = actionBtn.closest('.exercise-card');
      if (!card) return;
      const exIndex = Number(card.dataset.exIndex);
      const ex = appState.formExercises[exIndex];
      if (!ex) return;

      const action = actionBtn.dataset.action;

      if (action === 'remove-exercise') {
        if (appState.formExercises.length <= 1) return;
        appState.formExercises.splice(exIndex, 1);
        renderFormExercises();
      } else if (action === 'set-mode') {
        const targetMode = actionBtn.dataset.mode;
        if (targetMode && ex.setMode !== targetMode) {
          ex.setMode = targetMode;
          renderFormExercises();
        }
      } else if (action === 'add-detailed-set') {
        const lastSet = ex.detailedSets[ex.detailedSets.length - 1] || { reps: 10, weight: '' };
        ex.detailedSets.push({ reps: lastSet.reps, weight: lastSet.weight });
        renderFormExercises();
      } else if (action === 'remove-detailed-set') {
        const setIndex = Number(actionBtn.dataset.setIndex);
        if (ex.detailedSets.length > 1) {
          ex.detailedSets.splice(setIndex, 1);
          renderFormExercises();
        }
      }
    });
  }
  
  if (form) {
    form.addEventListener('submit', handleJournalSubmit);
  }
}

function renderFormExercises() {
  const container = document.getElementById('exercises-container');
  if (!container) return;

  const canDeleteExercise = appState.formExercises.length > 1;

  container.innerHTML = appState.formExercises
    .map((ex, index) => {
      const isSimple = ex.setMode !== 'detailed';

      const simplePanelHTML = `
        <div class="set-mode-panel">
          <div class="simple-set-grid">
            <div class="form-group">
              <label class="form-label">Jumlah Set <span class="required-mark">*</span></label>
              <input
                type="number"
                min="1"
                max="100"
                class="form-input"
                data-field="simpleSets"
                value="${escapeHtml(ex.simpleSets)}"
                placeholder="3"
              />
            </div>
            <div class="form-group">
              <label class="form-label">Repetisi / Set</label>
              <input
                type="number"
                min="0"
                max="1000"
                class="form-input"
                data-field="simpleReps"
                value="${escapeHtml(ex.simpleReps)}"
                placeholder="10"
              />
            </div>
            <div class="form-group">
              <label class="form-label">Beban (kg) <span class="optional-tag">(Opsional)</span></label>
              <input
                type="number"
                min="0"
                step="0.5"
                class="form-input"
                data-field="simpleWeight"
                value="${escapeHtml(ex.simpleWeight)}"
                placeholder="0"
              />
            </div>
          </div>
        </div>
      `;

      const detailedRowsHTML = ex.detailedSets
        .map(
          (setItem, sIdx) => `
          <div class="detailed-set-row">
            <span class="set-label-pill">Set ${sIdx + 1}</span>
            <input
              type="number"
              min="0"
              max="1000"
              class="form-input"
              data-field="detailedReps"
              data-set-index="${sIdx}"
              value="${escapeHtml(setItem.reps)}"
              placeholder="Repetisi"
              aria-label="Repetisi Set ${sIdx + 1}"
            />
            <input
              type="number"
              min="0"
              step="0.5"
              class="form-input"
              data-field="detailedWeight"
              data-set-index="${sIdx}"
              value="${escapeHtml(setItem.weight)}"
              placeholder="Beban kg (opsional)"
              aria-label="Beban Set ${sIdx + 1}"
            />
            <button
              type="button"
              class="btn-remove-set"
              data-action="remove-detailed-set"
              data-set-index="${sIdx}"
              ${ex.detailedSets.length <= 1 ? 'disabled' : ''}
              title="Hapus Set ${sIdx + 1}"
              aria-label="Hapus Set ${sIdx + 1}"
            >
              <i data-lucide="x"></i>
            </button>
          </div>
        `
        )
        .join('');

      const detailedPanelHTML = `
        <div class="set-mode-panel">
          <div class="detailed-sets-list">
            ${detailedRowsHTML}
          </div>
          <button type="button" class="btn-add-set" data-action="add-detailed-set">
            <i data-lucide="plus"></i>
            <span>Tambah Set</span>
          </button>
        </div>
      `;

      return `
        <article class="exercise-card glass-panel" data-ex-index="${index}">
          <div class="exercise-card__header">
            <div class="exercise-card__badge">
              <span class="exercise-card__num">${index + 1}</span>
              <span>Olahraga #${index + 1}</span>
            </div>
            ${
              canDeleteExercise
                ? `<button type="button" class="btn-danger-ghost" data-action="remove-exercise">
                    <i data-lucide="trash-2"></i>
                    <span>Hapus</span>
                  </button>`
                : ''
            }
          </div>

          <div class="form-group">
            <label class="form-label">
              Nama Olahraga / Gerakan <span class="required-mark">*</span>
            </label>
            <input
              type="text"
              class="form-input"
              data-field="name"
              value="${escapeHtml(ex.name)}"
              placeholder="Contoh: Push-up, Squat, Bench Press, Lari Pagi, Plank"
            />
          </div>

          <div class="mode-switch-wrapper">
            <span class="form-label">Metode Pencatatan Set</span>
            <div class="mode-switch" role="group" aria-label="Pilih metode pencatatan set">
              <button
                type="button"
                class="mode-switch__btn ${isSimple ? 'is-active' : ''}"
                data-action="set-mode"
                data-mode="simple"
              >
                <i data-lucide="layers"></i>
                <span>Simple Mode (Sama Tiap Set)</span>
              </button>
              <button
                type="button"
                class="mode-switch__btn ${!isSimple ? 'is-active' : ''}"
                data-action="set-mode"
                data-mode="detailed"
              >
                <i data-lucide="list-ordered"></i>
                <span>Detailed Mode (Per Set)</span>
              </button>
            </div>
          </div>

          ${isSimple ? simplePanelHTML : detailedPanelHTML}

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Durasi (Menit) <span class="optional-tag">(Opsional)</span></label>
              <input
                type="number"
                min="0"
                step="1"
                class="form-input"
                data-field="duration"
                value="${escapeHtml(ex.duration)}"
                placeholder="0"
              />
            </div>
            <div class="form-group">
              <label class="form-label">Jarak (km) <span class="optional-tag">(Opsional)</span></label>
              <input
                type="number"
                min="0"
                step="0.1"
                class="form-input"
                data-field="distance"
                value="${escapeHtml(ex.distance)}"
                placeholder="0"
              />
            </div>
            <div class="form-group">
              <label class="form-label">Catatan Gerakan <span class="optional-tag">(Opsional)</span></label>
              <input
                type="text"
                class="form-input"
                data-field="note"
                value="${escapeHtml(ex.note)}"
                placeholder="Istirahat 60 detik"
              />
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  refreshLucideIcons();
}

function handleJournalSubmit(event) {
  event.preventDefault();
  hideFormError();

  const dateVal = document.getElementById('journal-date').value;
  const noteVal = document.getElementById('journal-note').value.trim();

  if (!dateVal) {
    showFormError('Silakan pilih tanggal latihan terlebih dahulu.');
    return;
  }

  const isRestDay = appState.formSessionType === 'rest';
  const cleanedExercises = [];

  // Validasi daftar olahraga HANYA berjalan jika bukan Rest Day
  if (!isRestDay) {
    if (appState.formExercises.length === 0) {
      showFormError('Minimal harus ada satu aktivitas olahraga.');
      return;
    }

    for (let i = 0; i < appState.formExercises.length; i++) {
      const rawEx = appState.formExercises[i];
      const exName = String(rawEx.name || '').trim();

      if (!exName) {
        showFormError(`Nama olahraga pada item #${i + 1} wajib diisi.`);
        return;
      }

      if (rawEx.setMode === 'simple') {
        const sets = Number(rawEx.simpleSets);
        const reps = Number(rawEx.simpleReps || 0);
        const weight =
          rawEx.simpleWeight !== '' && rawEx.simpleWeight !== null
            ? Number(rawEx.simpleWeight)
            : '';

        if (!Number.isFinite(sets) || sets < 1) {
          showFormError(`Jumlah set pada "${exName}" minimal 1.`);
          return;
        }

        cleanedExercises.push({
          id: rawEx.id || generateId('ex'),
          name: exName,
          setMode: 'simple',
          simpleSets: Math.round(sets),
          simpleReps: Math.max(0, Math.round(reps)),
          simpleWeight: weight !== '' ? Math.max(0, weight) : '',
          detailedSets: [],
          duration: Math.max(0, Number(rawEx.duration) || 0),
          distance: Math.max(0, Number(rawEx.distance) || 0),
          note: String(rawEx.note || '').trim(),
        });
      } else {
        if (!Array.isArray(rawEx.detailedSets) || rawEx.detailedSets.length === 0) {
          showFormError(`Minimal harus ada 1 set pada "${exName}".`);
          return;
        }

        const cleanedSets = rawEx.detailedSets.map((s) => ({
          reps: Math.max(0, Math.round(Number(s.reps) || 0)),
          weight:
            s.weight !== '' && s.weight !== null && s.weight !== undefined
              ? Math.max(0, Number(s.weight) || 0)
              : '',
        }));

        cleanedExercises.push({
          id: rawEx.id || generateId('ex'),
          name: exName,
          setMode: 'detailed',
          simpleSets: cleanedSets.length,
          simpleReps: 0,
          simpleWeight: '',
          detailedSets: cleanedSets,
          duration: Math.max(0, Number(rawEx.duration) || 0),
          distance: Math.max(0, Number(rawEx.distance) || 0),
          note: String(rawEx.note || '').trim(),
        });
      }
    }
  }

  // Simpan perubahan (Mode Edit) atau Buat Jurnal Baru
  if (appState.editingJournalId) {
    const idx = appState.journals.findIndex((j) => j.id === appState.editingJournalId);
    if (idx !== -1) {
      const existing = appState.journals[idx];
      appState.journals[idx] = {
        ...existing,
        sessionType: isRestDay ? 'rest' : 'workout',
        date: dateVal,
        note: noteVal,
        exercises: cleanedExercises,
        updatedAt: new Date().toISOString(),
      };
      saveJournalsToStorage();
      const updatedDay = existing.dayNumber;
      resetJournalFormState();
      refreshAllViews();
      showToast(`Jurnal Hari ${updatedDay} berhasil diperbarui!`, 'success');
      navigateTo('my-journal');
    }
  } else {
    const newDayNumber = getNextDayNumber();
    const newJournal = {
      id: generateId('jrn'),
      dayNumber: newDayNumber,
      sessionType: isRestDay ? 'rest' : 'workout',
      date: dateVal,
      note: noteVal,
      exercises: cleanedExercises,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    appState.journals.push(newJournal);
    saveJournalsToStorage();
    resetJournalFormState();
    refreshAllViews();
    showToast(
      isRestDay
        ? `Rest Day (Hari ${newDayNumber}) berhasil dicatat!`
        : `Jurnal Hari ${newDayNumber} berhasil disimpan!`,
      'success'
    );
    navigateTo('my-journal');
  }
}

function showFormError(message) {
  const box = document.getElementById('form-error-box');
  if (!box) return;
  box.textContent = message;
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideFormError() {
  const box = document.getElementById('form-error-box');
  if (!box) return;
  box.hidden = true;
  box.textContent = '';
}

/* ==========================================================================
   5. METRICS & AGGREGATION CALCULATIONS
   ========================================================================== */
function getExerciseTotals(exercise) {
  let sets = 0;
  let reps = 0;

  if (exercise.setMode === 'detailed' && Array.isArray(exercise.detailedSets)) {
    sets = exercise.detailedSets.length;
    reps = exercise.detailedSets.reduce((sum, s) => sum + (Number(s.reps) || 0), 0);
  } else {
    sets = Number(exercise.simpleSets) || 0;
    reps = sets * (Number(exercise.simpleReps) || 0);
  }

  return {
    sets,
    reps,
    duration: Number(exercise.duration) || 0,
    distance: Number(exercise.distance) || 0,
  };
}

function getJournalTotals(journal) {
  return (journal.exercises || []).reduce(
    (acc, ex) => {
      const exTotals = getExerciseTotals(ex);
      acc.exercises += 1;
      acc.sets += exTotals.sets;
      acc.reps += exTotals.reps;
      acc.duration += exTotals.duration;
      acc.distance += exTotals.distance;
      return acc;
    },
    { exercises: 0, sets: 0, reps: 0, duration: 0, distance: 0 }
  );
}

function computeOverallStats(journals) {
  const uniqueNames = new Set();
  const totals = journals.reduce(
    (acc, journal) => {
      if (journal.sessionType !== 'rest') {
        acc.days += 1;
      }
      (journal.exercises || []).forEach((ex) => {
        if (ex.name) uniqueNames.add(ex.name.trim().toLowerCase());
        const t = getExerciseTotals(ex);
        acc.exercises += 1;
        acc.sets += t.sets;
        acc.reps += t.reps;
        acc.duration += t.duration;
        acc.distance += t.distance;
      });
      return acc;
    },
    { days: 0, exercises: 0, sets: 0, reps: 0, duration: 0, distance: 0 }
  );

  return {
    ...totals,
    uniqueExercises: uniqueNames.size,
  };
}

/* ==========================================================================
   6. RENDERING: DASHBOARD & JOURNAL CARDS
   ========================================================================== */
function refreshAllViews() {
  updateStorageStatusIndicators();
  updateFormDayIndicator();
  renderDashboard();
  renderMyJournalView();
  renderCalendarView();
  renderStatisticsView();
}

function renderDashboard() {
  const stats = computeOverallStats(appState.journals);

  const elDays = document.getElementById('dash-total-days');
  const elEx = document.getElementById('dash-total-exercises');
  const elDur = document.getElementById('dash-total-duration');
  const elLast = document.getElementById('dash-last-journal');
  const elLastMeta = document.getElementById('dash-last-journal-meta');

  if (elDays) elDays.textContent = stats.days;
  if (elEx) elEx.textContent = stats.exercises;
  if (elDur) elDur.textContent = Math.round(stats.duration);

  if (appState.journals.length > 0) {
    const sortedByDay = [...appState.journals].sort((a, b) => b.dayNumber - a.dayNumber);
    const latest = sortedByDay[0];
    if (elLast) elLast.textContent = `Hari ${latest.dayNumber}`;
    if (elLastMeta) elLastMeta.textContent = formatDisplayDate(latest.date);
  } else {
    if (elLast) elLast.textContent = 'Belum Ada';
    if (elLastMeta) elLastMeta.textContent = 'Mulai catatan pertamamu';
  }

  // Render 2 jurnal terbaru
  const recentContainer = document.getElementById('dashboard-recent-list');
  if (recentContainer) {
    if (appState.journals.length === 0) {
      recentContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon"><i data-lucide="clipboard-list"></i></div>
          <h3 class="empty-state__title">Belum Ada Catatan Latihan</h3>
          <p class="empty-state__text">
            Mulai jurnal pertamamu untuk mencatat gerakan, jumlah set, repetisi, dan progres harianmu.
          </p>
          <button type="button" class="btn-primary" data-nav="add-journal">
            <i data-lucide="plus"></i>
            <span>Mulai Jurnal Hari 1</span>
          </button>
        </div>
      `;
    } else {
      const recentTwo = [...appState.journals]
        .sort((a, b) => b.dayNumber - a.dayNumber)
        .slice(0, 2);

      recentContainer.innerHTML = `
        <div class="journal-cards-stack">
          ${recentTwo.map((journal) => buildJournalCardHTML(journal, false)).join('')}
        </div>
      `;
    }
  }

  // Render mini chart 7 hari terakhir
  renderDashboardMiniChart();
  refreshLucideIcons();
}

function buildJournalCardHTML(journal, showActions = true) {
  const isRest = journal.sessionType === 'rest';
  const totals = getJournalTotals(journal);

  const exercisesHTML = isRest
    ? `
      <div class="rest-day-banner">
        <i data-lucide="battery-charging"></i>
        <span>Hari istirahat tercatat untuk pemulihan fisik dan otot.</span>
      </div>
    `
    : (journal.exercises || [])
        .map((ex) => {
          const isDetailed = ex.setMode === 'detailed';
          const setDisplayHTML = isDetailed
            ? `
              <div class="detailed-badges">
                ${(ex.detailedSets || [])
                  .map(
                    (s, idx) =>
                      `<span class="detailed-badge">Set ${idx + 1}: <strong>${s.reps}</strong> reps${
                        s.weight !== '' && s.weight > 0 ? ` (${s.weight} kg)` : ''
                      }</span>`
                  )
                  .join('')}
              </div>
            `
            : `
              <div class="journal-ex-item__sets">
                <strong>${ex.simpleSets} Set</strong> × <strong>${ex.simpleReps} Reps</strong>
                ${ex.simpleWeight !== '' && ex.simpleWeight > 0 ? ` • <strong>${ex.simpleWeight} kg</strong>` : ''}
              </div>
            `;

          const extraMetrics = [];
          if (ex.duration > 0) extraMetrics.push(`⏱ ${ex.duration} menit`);
          if (ex.distance > 0) extraMetrics.push(`📍 ${ex.distance} km`);

          return `
            <div class="journal-ex-item">
              <div class="journal-ex-item__top">
                <span class="journal-ex-item__name">${escapeHtml(ex.name)}</span>
                <span class="mode-tag">${isDetailed ? 'Detailed' : 'Simple'}</span>
              </div>
              ${setDisplayHTML}
              ${
                extraMetrics.length > 0
                  ? `<div class="journal-ex-item__metrics">${extraMetrics.join(' • ')}</div>`
                  : ''
              }
              ${ex.note ? `<p class="journal-ex-item__note">"${escapeHtml(ex.note)}"</p>` : ''}
            </div>
          `;
        })
        .join('');

  const summaryPillsHTML = isRest
    ? `<span class="meta-pill"><i data-lucide="moon"></i> Rest Day / Pemulihan</span>`
    : `
      <span class="meta-pill"><i data-lucide="dumbbell"></i> ${totals.exercises} Olahraga</span>
      <span class="meta-pill"><i data-lucide="layers"></i> ${totals.sets} Set</span>
      <span class="meta-pill"><i data-lucide="repeat"></i> ${totals.reps} Reps</span>
      ${
        totals.duration > 0
          ? `<span class="meta-pill"><i data-lucide="timer"></i> ${totals.duration} Menit</span>`
          : ''
      }
      ${
        totals.distance > 0
          ? `<span class="meta-pill"><i data-lucide="map-pin"></i> ${totals.distance} km</span>`
          : ''
      }
    `;

  return `
    <article class="journal-card glass-panel ${isRest ? 'is-rest-day' : ''}">
      <div class="journal-card__top">
        <div class="journal-card__day-group">
          <span class="journal-day-pill">Hari ${journal.dayNumber}</span>
          <span class="journal-card__date">${formatDisplayDate(journal.date)}</span>
        </div>

        ${
          showActions
            ? `
          <div class="journal-card__actions">
            <button type="button" class="btn-edit-ghost" data-edit-journal="${journal.id}">
              <i data-lucide="pencil"></i>
              <span>Edit</span>
            </button>
            <button type="button" class="btn-danger-ghost" data-delete-journal="${journal.id}">
              <i data-lucide="trash-2"></i>
              <span>Hapus</span>
            </button>
          </div>
        `
            : ''
        }
      </div>

      <div class="journal-card__summary-pills">
        ${summaryPillsHTML}
      </div>

      ${journal.note ? `<p class="journal-card__note">${escapeHtml(journal.note)}</p>` : ''}

      ${
        isRest
          ? exercisesHTML
          : `<div class="journal-exercises-grid">${exercisesHTML}</div>`
      }
    </article>
  `;
}

/* ==========================================================================
   7. MY JOURNAL VIEW (SEARCH, FILTER, EDIT, DELETE)
   ========================================================================== */
function setupFilterListeners() {
  const searchInput = document.getElementById('journal-search');
  const modeSelect = document.getElementById('filter-mode');
  const monthSelect = document.getElementById('filter-month');
  const sortSelect = document.getElementById('filter-sort');
  const clearBtn = document.getElementById('btn-clear-filters');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      appState.filters.search = e.target.value;
      renderMyJournalView();
    });
  }

  if (modeSelect) {
    modeSelect.addEventListener('change', (e) => {
      appState.filters.mode = e.target.value;
      renderMyJournalView();
    });
  }

  if (monthSelect) {
    monthSelect.addEventListener('change', (e) => {
      appState.filters.month = e.target.value;
      renderMyJournalView();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      appState.filters.sort = e.target.value;
      renderMyJournalView();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      appState.filters = { search: '', mode: 'all', month: 'all', sort: 'asc' };
      if (searchInput) searchInput.value = '';
      if (modeSelect) modeSelect.value = 'all';
      if (monthSelect) monthSelect.value = 'all';
      if (sortSelect) sortSelect.value = 'asc';
      renderMyJournalView();
    });
  }

  // Delegasi klik Edit & Hapus di seluruh halaman
  document.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-journal]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-edit-journal');
      startEditJournal(id);
      return;
    }

    const delBtn = event.target.closest('[data-delete-journal]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-journal');
      promptDeleteJournal(id);
    }
  });
}

function populateMonthFilterOptions() {
  const monthSelect = document.getElementById('filter-month');
  if (!monthSelect) return;

  const currentVal = appState.filters.month;
  const monthKeys = Array.from(
    new Set(appState.journals.map((j) => j.date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  monthSelect.innerHTML =
    `<option value="all">Semua Bulan</option>` +
    monthKeys
      .map((ym) => {
        const [y, m] = ym.split('-').map(Number);
        const label = new Intl.DateTimeFormat('id-ID', {
          month: 'long',
          year: 'numeric',
        }).format(new Date(y, m - 1, 1));
        return `<option value="${ym}">${label}</option>`;
      })
      .join('');

  if (monthKeys.includes(currentVal)) {
    monthSelect.value = currentVal;
  } else {
    monthSelect.value = 'all';
    appState.filters.month = 'all';
  }
}

function renderMyJournalView() {
  populateMonthFilterOptions();

  const listEl = document.getElementById('my-journal-list');
  const countLabel = document.getElementById('journal-count-label');
  const clearBtn = document.getElementById('btn-clear-filters');
  if (!listEl) return;

  const { search, mode, month, sort } = appState.filters;
  const query = search.trim().toLowerCase();

  const isFiltered = query !== '' || mode !== 'all' || month !== 'all';
  if (clearBtn) clearBtn.hidden = !isFiltered;

  const filtered = appState.journals
    .filter((journal) => {
      if (month !== 'all' && !journal.date.startsWith(month)) return false;

      if (mode !== 'all') {
        if (mode === 'rest') {
          if (journal.sessionType !== 'rest') return false;
        } else {
          if (journal.sessionType === 'rest') return false;
          const hasMode = (journal.exercises || []).some((ex) => ex.setMode === mode);
          if (!hasMode) return false;
        }
      }
      if (query) {
        const dayText = `hari ${journal.dayNumber}`;
        const noteMatch = (journal.note || '').toLowerCase().includes(query);
        const dateMatch = formatDisplayDate(journal.date).toLowerCase().includes(query);
        const exMatch = (journal.exercises || []).some(
          (ex) =>
            (ex.name || '').toLowerCase().includes(query) ||
            (ex.note || '').toLowerCase().includes(query)
        );
        if (!dayText.includes(query) && !noteMatch && !dateMatch && !exMatch) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => (sort === 'desc' ? b.dayNumber - a.dayNumber : a.dayNumber - b.dayNumber));

  if (countLabel) {
    countLabel.textContent = `${filtered.length} jurnal`;
  }

  if (appState.journals.length === 0) {
    listEl.innerHTML = `
      <div class="glass-panel section-card">
        <div class="empty-state empty-state--compact">
          <div class="empty-state__icon"><i data-lucide="book-open"></i></div>
          <h3 class="empty-state__title">Jurnal Masih Kosong</h3>
          <p class="empty-state__text">
            Belum ada catatan olahraga yang tersimpan. Klik tombol di bawah untuk mencatat Hari 1.
          </p>
          <button type="button" class="btn-primary" data-nav="add-journal">
            <i data-lucide="plus"></i>
            <span>Catat Latihan Pertama</span>
          </button>
        </div>
      </div>
    `;
  } else if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="glass-panel section-card">
        <div class="empty-state empty-state--compact">
          <div class="empty-state__icon"><i data-lucide="search-x"></i></div>
          <h3 class="empty-state__title">Tidak Ditemukan</h3>
          <p class="empty-state__text">
            Tidak ada jurnal yang cocok dengan kata kunci atau filter yang dipilih.
          </p>
        </div>
      </div>
    `;
  } else {
    listEl.innerHTML = filtered.map((journal) => buildJournalCardHTML(journal, true)).join('');
  }

  refreshLucideIcons();
}

function promptDeleteJournal(journalId) {
  const target = appState.journals.find((j) => j.id === journalId);
  if (!target) return;

  openConfirmModal({
    title: `Hapus Jurnal Hari ${target.dayNumber}?`,
    description: `Catatan latihan tanggal ${formatDisplayDate(
      target.date
    )} akan dihapus secara permanen dari penyimpanan lokal.`,
    confirmText: 'Ya, Hapus',
    isDanger: true,
    onConfirm: () => {
      appState.journals = appState.journals.filter((j) => j.id !== journalId);
      if (appState.editingJournalId === journalId) {
        resetJournalFormState();
      }
      saveJournalsToStorage();
      refreshAllViews();
      showToast(`Jurnal Hari ${target.dayNumber} telah dihapus.`, 'success');
    },
  });
}

/* ==========================================================================
   8. CALENDAR VIEW
   ========================================================================== */
function setupCalendarControls() {
  const prevBtn = document.getElementById('btn-cal-prev');
  const nextBtn = document.getElementById('btn-cal-next');
  const todayBtn = document.getElementById('btn-cal-today');
  const daysGrid = document.getElementById('calendar-days-grid');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      appState.calendarState.month -= 1;
      if (appState.calendarState.month < 0) {
        appState.calendarState.month = 11;
        appState.calendarState.year -= 1;
      }
      renderCalendarView();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      appState.calendarState.month += 1;
      if (appState.calendarState.month > 11) {
        appState.calendarState.month = 0;
        appState.calendarState.year += 1;
      }
      renderCalendarView();
    });
  }

  if (todayBtn) {
    todayBtn.addEventListener('click', () => {
      const now = new Date();
      appState.calendarState.year = now.getFullYear();
      appState.calendarState.month = now.getMonth();
      appState.calendarState.selectedDate = getTodayISODate();
      renderCalendarView();
    });
  }

  if (daysGrid) {
    daysGrid.addEventListener('click', (event) => {
      const cell = event.target.closest('[data-cal-date]');
      if (!cell) return;
      appState.calendarState.selectedDate = cell.getAttribute('data-cal-date');
      renderCalendarView();
    });
  }
}

function renderCalendarView() {
  const { year, month, selectedDate } = appState.calendarState;
  const monthTitleEl = document.getElementById('calendar-month-year');
  const monthSummaryEl = document.getElementById('calendar-month-summary');
  const daysGridEl = document.getElementById('calendar-days-grid');

  if (!daysGridEl) return;

  const monthTitle = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month, 1));

  if (monthTitleEl) {
    monthTitleEl.textContent = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);
  }

  // Kelompokkan jurnal berdasarkan tanggal ISO
  const journalsByDate = new Map();
  appState.journals.forEach((j) => {
    if (!journalsByDate.has(j.date)) journalsByDate.set(j.date, []);
    journalsByDate.get(j.date).push(j);
  });

  const prefixYM = `${year}-${String(month + 1).padStart(2, '0')}`;
  let activeDaysInMonth = 0;
  journalsByDate.forEach((list, dateKey) => {
    const hasWorkoutOnDate = list.some((j) => j.sessionType !== 'rest');
    if (dateKey.startsWith(prefixYM) && hasWorkoutOnDate) activeDaysInMonth += 1;
  });

  if (monthSummaryEl) {
    monthSummaryEl.textContent = `${activeDaysInMonth} hari aktif tercatat bulan ini`;
  }

  // Hitung offset hari pertama (Senin = 0 ... Minggu = 6)
  const firstDayJS = new Date(year, month, 1).getDay();
  const startOffset = firstDayJS === 0 ? 6 : firstDayJS - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayISO = getTodayISODate();

  let gridHTML = '';
  for (let i = 0; i < startOffset; i++) {
    gridHTML += `<div class="calendar-day-spacer" aria-hidden="true"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const isoDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayJournals = journalsByDate.get(isoDate) || [];
    const hasAnyJournal = dayJournals.length > 0;
    const hasWorkout = dayJournals.some((j) => j.sessionType !== 'rest');
    const hasRest = dayJournals.some((j) => j.sessionType === 'rest');
    const isToday = isoDate === todayISO;
    const isSelected = isoDate === selectedDate;

    const firstDayNum = hasAnyJournal
      ? [...dayJournals].sort((a, b) => a.dayNumber - b.dayNumber)[0].dayNumber
      : null;

    const classes = [
      'calendar-day-cell',
      hasWorkout ? 'has-journal' : '',
      hasRest ? 'has-rest' : '',
      isToday ? 'is-today' : '',
      isSelected ? 'is-selected' : '',
    ]
      .filter(Boolean)
      .join(' ');

    gridHTML += `
      <button
        type="button"
        class="${classes}"
        data-cal-date="${isoDate}"
        aria-label="${formatDisplayDate(isoDate)}${hasAnyJournal ? `, ${dayJournals.length} jurnal` : ''}"
      >
        <span class="calendar-day-cell__num">${day}</span>
        ${
          hasAnyJournal
            ? `<span class="calendar-day-cell__tag">${hasWorkout ? `H${firstDayNum}` : 'Rest'}</span>
               <span class="calendar-day-cell__dot"></span>`
            : ''
        }
      </button>
    `;
  }

  daysGridEl.innerHTML = gridHTML;
  renderSelectedCalendarDatePanel(selectedDate, journalsByDate.get(selectedDate) || []);
  refreshLucideIcons();
}

function renderSelectedCalendarDatePanel(isoDate, journals) {
  const titleEl = document.getElementById('calendar-selected-date-title');
  const subtitleEl = document.getElementById('calendar-selected-date-subtitle');
  const listEl = document.getElementById('calendar-selected-journals');

  if (!listEl) return;

  if (titleEl) titleEl.textContent = formatDisplayDate(isoDate);

  if (journals.length === 0) {
    if (subtitleEl) subtitleEl.textContent = 'Tidak ada aktivitas latihan tercatat pada tanggal ini';
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="calendar-plus"></i></div>
        <h3 class="empty-state__title">Hari Istirahat / Belum Dicatat</h3>
        <p class="empty-state__text">
          Ingin menambahkan catatan olahraga untuk tanggal ${formatDisplayDate(isoDate)}?
        </p>
        <button type="button" class="btn-primary" id="btn-add-for-selected-date">
          <i data-lucide="plus"></i>
          <span>Catat di Tanggal Ini</span>
        </button>
      </div>
    `;

    const quickAddBtn = document.getElementById('btn-add-for-selected-date');
    if (quickAddBtn) {
      quickAddBtn.addEventListener('click', () => {
        resetJournalFormState();
        const dateInput = document.getElementById('journal-date');
        if (dateInput) dateInput.value = isoDate;
        navigateTo('add-journal');
      });
    }
  } else {
    if (subtitleEl) subtitleEl.textContent = `${journals.length} sesi jurnal tercatat`;
    const sorted = [...journals].sort((a, b) => a.dayNumber - b.dayNumber);
    listEl.innerHTML = `
      <div class="journal-cards-stack">
        ${sorted.map((j) => buildJournalCardHTML(j, true)).join('')}
      </div>
    `;
  }
}

/* ==========================================================================
   9. STATISTICS VIEW & CHART.JS
   ========================================================================== */
function setupStatisticsControls() {
  document.querySelectorAll('[data-chart-period]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-chart-period]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      appState.chartConfig.period = btn.getAttribute('data-chart-period');
      renderStatisticsChart();
      renderWorkoutRestActivityChart();
    });
  });

  const metricSelect = document.getElementById('stats-metric-select');
  if (metricSelect) {
    metricSelect.addEventListener('change', (e) => {
      appState.chartConfig.metric = e.target.value;
      renderStatisticsChart();
      renderWorkoutRestActivityChart();
    });
  }
}

function renderStatisticsView() {
  const stats = computeOverallStats(appState.journals);

  const elEx = document.getElementById('stat-total-exercises');
  const elUnique = document.getElementById('stat-unique-exercises');
  const elSets = document.getElementById('stat-total-sets');
  const elAvgSets = document.getElementById('stat-avg-sets');
  const elReps = document.getElementById('stat-total-reps');
  const elAvgReps = document.getElementById('stat-avg-reps');
  const elDur = document.getElementById('stat-total-duration');
  const elDist = document.getElementById('stat-total-distance');

  const avgSets = stats.days > 0 ? (stats.sets / stats.days).toFixed(1) : 0;
  const avgReps = stats.days > 0 ? Math.round(stats.reps / stats.days) : 0;

  if (elEx) elEx.textContent = stats.exercises;
  if (elUnique) elUnique.textContent = `${stats.uniqueExercises} jenis gerakan berbeda`;
  if (elSets) elSets.textContent = stats.sets;
  if (elAvgSets) elAvgSets.textContent = `Rata-rata ${avgSets} set / hari`;
  if (elReps) elReps.textContent = stats.reps;
  if (elAvgReps) elAvgReps.textContent = `Rata-rata ${avgReps} reps / hari`;
  if (elDur) elDur.textContent = Math.round(stats.duration);
  if (elDist) elDist.textContent = `Total jarak: ${Number(stats.distance.toFixed(1))} km`;

  renderPeriodSummaries();
  renderExerciseBreakdown();
  renderStatisticsChart();
  renderWorkoutRestActivityChart();
  refreshLucideIcons();
}

function renderPeriodSummaries() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Minggu
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const mondayISO = toLocalISODate(monday);
  const sundayISO = toLocalISODate(sunday);

  const weeklyJournals = appState.journals.filter(
    (j) => j.date >= mondayISO && j.date <= sundayISO
  );
  const weeklyStats = computeOverallStats(weeklyJournals);

  const wRange = document.getElementById('weekly-range-label');
  const wBadge = document.getElementById('weekly-trend-badge');
  const wDays = document.getElementById('weekly-days');
  const wSets = document.getElementById('weekly-sets');
  const wReps = document.getElementById('weekly-reps');
  const wDur = document.getElementById('weekly-duration');

  if (wRange) wRange.textContent = `${formatShortDate(mondayISO)} – ${formatShortDate(sundayISO)}`;
  if (wBadge) wBadge.textContent = `${weeklyStats.days} Hari Aktif`;
  if (wDays) wDays.textContent = weeklyStats.days;
  if (wSets) wSets.textContent = weeklyStats.sets;
  if (wReps) wReps.textContent = weeklyStats.reps;
  if (wDur) wDur.textContent = `${Math.round(weeklyStats.duration)}m`;

  // Bulan berjalan
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthlyJournals = appState.journals.filter((j) => j.date.startsWith(currentMonthPrefix));
  const monthlyStats = computeOverallStats(monthlyJournals);

  const monthName = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(now);

  const mRange = document.getElementById('monthly-range-label');
  const mBadge = document.getElementById('monthly-trend-badge');
  const mDays = document.getElementById('monthly-days');
  const mSets = document.getElementById('monthly-sets');
  const mReps = document.getElementById('monthly-reps');
  const mDur = document.getElementById('monthly-duration');

  if (mRange) mRange.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  if (mBadge) mBadge.textContent = `${monthlyStats.days} Hari Aktif`;
  if (mDays) mDays.textContent = monthlyStats.days;
  if (mSets) mSets.textContent = monthlyStats.sets;
  if (mReps) mReps.textContent = monthlyStats.reps;
  if (mDur) mDur.textContent = `${Math.round(monthlyStats.duration)}m`;
}

function renderExerciseBreakdown() {
  const container = document.getElementById('exercise-breakdown-list');
  if (!container) return;

  if (appState.journals.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="activity"></i></div>
        <h3 class="empty-state__title">Belum Ada Data Gerakan</h3>
        <p class="empty-state__text">
          Statistik per jenis olahraga akan otomatis muncul setelah kamu mencatat jurnal pertama.
        </p>
      </div>
    `;
    return;
  }

  const map = new Map();
  appState.journals.forEach((journal) => {
    (journal.exercises || []).forEach((ex) => {
      const key = ex.name.trim().toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          name: ex.name.trim(),
          sessions: 0,
          sets: 0,
          reps: 0,
          duration: 0,
          distance: 0,
        });
      }
      const item = map.get(key);
      const totals = getExerciseTotals(ex);
      item.sessions += 1;
      item.sets += totals.sets;
      item.reps += totals.reps;
      item.duration += totals.duration;
      item.distance += totals.distance;
    });
  });

  const sortedItems = Array.from(map.values()).sort((a, b) => b.sessions - a.sessions);
  const maxSessions = sortedItems[0] ? sortedItems[0].sessions : 1;

  container.innerHTML = `
    <div class="breakdown-list">
      ${sortedItems
        .map((item) => {
          const pct = Math.round((item.sessions / maxSessions) * 100);
          return `
            <div class="breakdown-item">
              <div class="breakdown-item__header">
                <span class="breakdown-item__name">${escapeHtml(item.name)}</span>
                <span class="breakdown-item__count">${item.sessions}× dicatat</span>
              </div>
              <div class="breakdown-bar-track">
                <div class="breakdown-bar-fill" style="width: ${pct}%"></div>
              </div>
              <div class="breakdown-item__stats">
                <span><strong>${item.sets}</strong> Set</span>
                <span><strong>${item.reps}</strong> Reps</span>
                ${item.duration > 0 ? `<span><strong>${item.duration}</strong> Menit</span>` : ''}
                ${item.distance > 0 ? `<span><strong>${item.distance}</strong> km</span>` : ''}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function buildChartDataset(period, metric) {
  const labels = [];
  const values = [];

  const getMetricValue = (journal) => {
    const t = getJournalTotals(journal);
    if (metric === 'sets') return t.sets;
    if (metric === 'duration') return t.duration;
    return t.reps;
  };

  if (period === 'weekly') {
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = toLocalISODate(d);
      labels.push(formatShortDate(iso));
      const sum = appState.journals
        .filter((j) => j.date === iso)
        .reduce((acc, j) => acc + getMetricValue(j), 0);
      values.push(sum);
    }
  } else if (period === 'monthly') {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      labels.push(`${day}`);
      const sum = appState.journals
        .filter((j) => j.date === iso)
        .reduce((acc, j) => acc + getMetricValue(j), 0);
      values.push(sum);
    }
  } else {
    // By Day (Hari 1, Hari 2, dst)
    const sorted = [...appState.journals]
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .slice(-14);

    sorted.forEach((j) => {
      labels.push(`Hari ${j.dayNumber}`);
      values.push(getMetricValue(j));
    });
  }

  return { labels, values };
}

function renderDashboardMiniChart() {
  const area = document.getElementById('dashboard-chart-area');
  if (!area) return;

  if (appState.journals.length === 0) {
    if (appState.charts.dashboard) {
      appState.charts.dashboard.destroy();
      appState.charts.dashboard = null;
    }
    area.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="bar-chart-2"></i></div>
        <h3 class="empty-state__title">Grafik Menunggu Data</h3>
        <p class="empty-state__text">
          Grafik aktivitas harian akan ditampilkan di sini setelah ada jurnal tersimpan.
        </p>
      </div>
    `;
    return;
  }

  area.innerHTML = `
    <div class="chart-canvas-wrapper chart-canvas-wrapper--mini">
      <canvas id="dashboard-weekly-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('dashboard-weekly-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.dashboard) {
    appState.charts.dashboard.destroy();
  }

  const { labels, values } = buildChartDataset('weekly', 'reps');

  appState.charts.dashboard = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Total Repetisi',
          data: values,
          backgroundColor: 'rgba(183, 243, 107, 0.78)',
          hoverBackgroundColor: '#B7F36B',
          borderRadius: 8,
          maxBarThickness: 32,
        },
      ],
    },
    options: getCommonChartOptions('Reps'),
  });
}

function renderStatisticsChart() {
  const container = document.getElementById('stats-main-chart-container');
  const subtitleEl = document.getElementById('stats-chart-subtitle');
  if (!container) return;

  const { period, metric } = appState.chartConfig;

  const metricNames = {
    reps: 'Repetisi',
    sets: 'Set',
    duration: 'Durasi (Menit)',
  };

  const periodNames = {
    weekly: 'dalam 7 hari terakhir',
    monthly: 'sepanjang bulan berjalan',
    'by-day': 'berdasarkan urutan Hari 1 ke atas',
  };

  if (subtitleEl) {
    subtitleEl.textContent = `Volume ${metricNames[metric]} ${periodNames[period]}`;
  }

  if (appState.journals.length === 0) {
    if (appState.charts.statistics) {
      appState.charts.statistics.destroy();
      appState.charts.statistics = null;
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="line-chart"></i></div>
        <h3 class="empty-state__title">Belum Ada Grafik Progres</h3>
        <p class="empty-state__text">
          Catat minimal satu jurnal latihan untuk melihat visualisasi grafik progresmu.
        </p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="chart-canvas-wrapper">
      <canvas id="statistics-main-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('statistics-main-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.statistics) {
    appState.charts.statistics.destroy();
  }

  const { labels, values } = buildChartDataset(period, metric);
  const chartType = period === 'by-day' ? 'line' : 'bar';

  appState.charts.statistics = new window.Chart(canvas, {
    type: chartType,
    data: {
      labels,
      datasets: [
        {
          label: metricNames[metric],
          data: values,
          backgroundColor:
            chartType === 'line' ? 'rgba(183, 243, 107, 0.16)' : 'rgba(183, 243, 107, 0.8)',
          borderColor: '#B7F36B',
          borderWidth: chartType === 'line' ? 2.5 : 0,
          pointBackgroundColor: '#B7F36B',
          pointRadius: chartType === 'line' ? 4 : 0,
          fill: chartType === 'line',
          tension: 0.35,
          borderRadius: 8,
          maxBarThickness: 36,
        },
      ],
    },
    options: getCommonChartOptions(metricNames[metric]),
  });
}

function getCommonChartOptions(unitLabel) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'rgba(16, 19, 16, 0.94)',
        titleColor: '#F5F7F2',
        bodyColor: '#B7F36B',
        borderColor: 'rgba(183, 243, 107, 0.35)',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
        callbacks: {
          label: (ctx) => `${ctx.parsed.y} ${unitLabel}`,
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: '#929A90',
          font: {
            family: "'DM Sans', sans-serif",
            size: 11,
          },
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(255, 255, 255, 0.06)',
        },
        ticks: {
          color: '#929A90',
          precision: 0,
          font: {
            family: "'DM Sans', sans-serif",
            size: 11,
          },
        },
      },
    },
  };
}

/* ==========================================================================
   METRIK BARU: WORKOUT & REST ACTIVITY (1 TANGGAL = 1 STATUS AKTIVITAS)
   ========================================================================== */
function getDailyActivityStatusMap() {
  const statusByDate = new Map();

  // Urutkan berdasarkan dayNumber agar jika ada >1 entri pada tanggal yang sama,
  // status Sesi Latihan ('workout') tetap diprioritaskan dan tidak terhitung ganda.
  const sorted = [...appState.journals].sort((a, b) => a.dayNumber - b.dayNumber);

  sorted.forEach((journal) => {
    const dateKey = journal.date;
    if (!dateKey) return;

    const currentStatus = statusByDate.get(dateKey);
    const incomingStatus = journal.sessionType === 'rest' ? 'rest' : 'workout';

    if (!currentStatus) {
      statusByDate.set(dateKey, {
        status: incomingStatus,
        dayNumber: journal.dayNumber,
        date: dateKey,
        note: journal.note || '',
      });
    } else if (currentStatus.status === 'rest' && incomingStatus === 'workout') {
      statusByDate.set(dateKey, {
        status: 'workout',
        dayNumber: journal.dayNumber,
        date: dateKey,
        note: journal.note || currentStatus.note,
      });
    }
  });

  return statusByDate;
}

function buildWorkoutRestDataset(period) {
  const labels = [];
  const data = [];
  const bgColors = [];
  const hoverColors = [];
  const metaList = [];

  const statusMap = getDailyActivityStatusMap();

  const pushEntry = (label, entry) => {
    labels.push(label);

    if (!entry) {
      // Tidak ada jurnal pada tanggal tersebut -> nilai null agar tidak tampil batang
      data.push(null);
      bgColors.push('transparent');
      hoverColors.push('transparent');
      metaList.push(null);
      return;
    }

    const isWorkout = entry.status === 'workout';
    data.push(1);
    bgColors.push(isWorkout ? 'rgba(183, 243, 107, 0.85)' : 'rgba(96, 165, 250, 0.85)');
    hoverColors.push(isWorkout ? '#B7F36B' : '#60a5fa');
    metaList.push(entry);
  };

  if (period === 'weekly') {
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = toLocalISODate(d);
      pushEntry(formatShortDate(iso), statusMap.get(iso) || null);
    }
  } else if (period === 'monthly') {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      pushEntry(`${day}`, statusMap.get(iso) || null);
    }
  } else {
    // Filter 'by-day' (Per Hari): Urutkan tanggal unik dari jurnal yang tercatat
    const uniqueDates = Array.from(statusMap.keys()).sort((a, b) => a.localeCompare(b));
    uniqueDates.forEach((iso) => {
      const entry = statusMap.get(iso);
      pushEntry(`Hari ${entry.dayNumber}`, entry);
    });
  }

  return { labels, data, bgColors, hoverColors, metaList };
}

function renderWorkoutRestActivityChart() {
  const container = document.getElementById('stats-activity-chart-container');
  const subtitleEl = document.getElementById('activity-pattern-subtitle');
  if (!container) return;

  const { period } = appState.chartConfig;

  const periodDescriptions = {
    weekly: 'Pola status aktivitas harian dalam 7 hari terakhir',
    monthly: 'Pola status aktivitas harian sepanjang bulan berjalan',
    'by-day': 'Pola status aktivitas per tanggal unik yang tercatat',
  };

  if (subtitleEl) {
    subtitleEl.textContent = periodDescriptions[period] || periodDescriptions.weekly;
  }

  if (appState.journals.length === 0) {
    if (appState.charts.activityPattern) {
      appState.charts.activityPattern.destroy();
      appState.charts.activityPattern = null;
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="calendar-check"></i></div>
        <h3 class="empty-state__title">Belum Ada Pola Aktivitas</h3>
        <p class="empty-state__text">
          Catat Sesi Latihan atau Rest Day untuk melihat pola aktivitas harianmu di sini.
        </p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="chart-canvas-wrapper chart-canvas-wrapper--activity">
      <canvas id="statistics-activity-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('statistics-activity-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.activityPattern) {
    appState.charts.activityPattern.destroy();
  }

  const { labels, data, bgColors, hoverColors, metaList } = buildWorkoutRestDataset(period);

  appState.charts.activityPattern = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Status Aktivitas',
          data,
          backgroundColor: bgColors,
          hoverBackgroundColor: hoverColors,
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 34,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 450,
        easing: 'easeOutQuart',
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: 'rgba(16, 19, 16, 0.94)',
          titleColor: '#F5F7F2',
          bodyColor: '#F5F7F2',
          borderColor: 'rgba(255, 255, 255, 0.16)',
          borderWidth: 1,
          padding: 11,
          displayColors: true,
          filter: (tooltipItem) => metaList[tooltipItem.dataIndex] !== null,
          callbacks: {
            title: (items) => {
              if (!items.length) return '';
              const meta = metaList[items[0].dataIndex];
              return meta ? `${formatDisplayDate(meta.date)} (Hari ${meta.dayNumber})` : '';
            },
            label: (ctx) => {
              const meta = metaList[ctx.dataIndex];
              if (!meta) return '';
              return meta.status === 'workout' ? ' Status: Workout' : ' Status: Rest Day';
            },
            labelColor: (ctx) => {
              const meta = metaList[ctx.dataIndex];
              const color = meta && meta.status === 'rest' ? '#60a5fa' : '#B7F36B';
              return {
                borderColor: color,
                backgroundColor: color,
                borderRadius: 3,
              };
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: '#929A90',
            font: {
              family: "'DM Sans', sans-serif",
              size: 11,
            },
          },
        },
        y: {
          min: 0,
          max: 1.25,
          grid: {
            color: 'rgba(255, 255, 255, 0.05)',
          },
          ticks: {
            stepSize: 1,
            color: '#929A90',
            font: {
              family: "'DM Sans', sans-serif",
              size: 11,
            },
            callback: (val) => (val === 1 ? 'Tercatat' : ''),
          },
        },
      },
    },
  });
}

/* ==========================================================================
   10. EXPORT, IMPORT & RESET DATA MANAGEMENT
   ========================================================================== */
function setupBackupControls() {
  const exportBtn = document.getElementById('btn-export-json');
  const triggerImportBtn = document.getElementById('btn-trigger-import');
  const fileInput = document.getElementById('import-json-input');
  const resetAllBtn = document.getElementById('btn-reset-all-data');

  if (exportBtn) {
    exportBtn.addEventListener('click', handleExportJSON);
  }

  if (triggerImportBtn && fileInput) {
    triggerImportBtn.addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', handleImportJSONFile);
  }

  if (resetAllBtn) {
    resetAllBtn.addEventListener('click', () => {
      if (appState.journals.length === 0) {
        showToast('Penyimpanan sudah kosong.', 'error');
        return;
      }

      openConfirmModal({
        title: 'Hapus Seluruh Data REPLOG?',
        description: `Semua ${appState.journals.length} jurnal latihan akan dihapus permanen dan nomor urut akan kembali ke Hari 1.`,
        confirmText: 'Hapus Semua',
        isDanger: true,
        onConfirm: () => {
          appState.journals = [];
          saveJournalsToStorage();
          resetJournalFormState();
          refreshAllViews();
          showToast('Seluruh data berhasil direset.', 'success');
        },
      });
    });
  }
}

function handleExportJSON() {
  if (appState.journals.length === 0) {
    showToast('Belum ada jurnal untuk di-export.', 'error');
    return;
  }

  const payload = {
    app: 'REPLOG',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    totalJournals: appState.journals.length,
    journals: appState.journals,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `replog-backup-${getTodayISODate()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast(`Backup berhasil diunduh (${appState.journals.length} jurnal).`, 'success');
}

function handleImportJSONFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    try {
      const parsed = JSON.parse(loadEvent.target.result);
      const rawList = Array.isArray(parsed) ? parsed : parsed.journals;

      if (!Array.isArray(rawList)) {
        showToast('Format file JSON tidak valid untuk REPLOG.', 'error');
        return;
      }

      const modeSelect = document.getElementById('import-mode-select');
      const importMode = modeSelect ? modeSelect.value : 'merge';

      if (importMode === 'replace') {
        openConfirmModal({
          title: 'Timpa Seluruh Data Saat Ini?',
          description: `Data saat ini (${appState.journals.length} jurnal) akan diganti sepenuhnya dengan ${rawList.length} jurnal dari file backup.`,
          confirmText: 'Ya, Restore Penuh',
          isDanger: false,
          onConfirm: () => applyImportedData(rawList, 'replace'),
        });
      } else {
        applyImportedData(rawList, 'merge');
      }
    } catch (error) {
      console.error('Error parsing JSON backup:', error);
      showToast('File JSON rusak atau tidak dapat dibaca.', 'error');
    }
  };

  reader.readAsText(file);
}

function applyImportedData(rawList, mode) {
  if (mode === 'replace') {
    appState.journals = rawList.map((item, idx) => normalizeJournalRecord(item, idx + 1));
    saveJournalsToStorage();
    resetJournalFormState();
    refreshAllViews();
    showToast(`Restore berhasil: ${appState.journals.length} jurnal dimuat.`, 'success');
    return;
  }

  // Mode merge (gabungkan dengan aman tanpa menimpa ID atau nomor hari yang bentrok)
  const existingIds = new Set(appState.journals.map((j) => j.id));
  const usedDayNumbers = new Set(appState.journals.map((j) => Number(j.dayNumber)));
  let nextDay = getNextDayNumber();
  let addedCount = 0;

  rawList.forEach((rawItem) => {
    const normalized = normalizeJournalRecord(rawItem, nextDay);
    if (existingIds.has(normalized.id)) {
      normalized.id = generateId('jrn');
    }
    if (usedDayNumbers.has(normalized.dayNumber)) {
      normalized.dayNumber = nextDay;
    }
    usedDayNumbers.add(normalized.dayNumber);
    existingIds.add(normalized.id);
    nextDay = Math.max(nextDay + 1, normalized.dayNumber + 1);

    appState.journals.push(normalized);
    addedCount += 1;
  });

  saveJournalsToStorage();
  resetJournalFormState();
  refreshAllViews();
  showToast(`${addedCount} jurnal berhasil digabungkan!`, 'success');
}

/* ==========================================================================
   11. MODAL KONFIRMASI, TOAST & DATE/STRING UTILITIES
   ========================================================================== */
function setupConfirmModal() {
  const modal = document.getElementById('confirm-modal');
  const cancelBtn = document.getElementById('btn-cancel-modal');
  const confirmBtn = document.getElementById('btn-confirm-modal');

  if (cancelBtn) {
    cancelBtn.addEventListener('click', closeConfirmModal);
  }

  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      const cb = confirmModalCallback;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });
  }

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeConfirmModal();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeConfirmModal();
    }
  });
}

function openConfirmModal({ title, description, confirmText = 'Ya, Lanjutkan', isDanger = true, onConfirm }) {
  const modal = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const descEl = document.getElementById('confirm-modal-desc');
  const confirmBtn = document.getElementById('btn-confirm-modal');
  const iconBox = document.getElementById('confirm-modal-icon-box');

  if (!modal) return;

  if (titleEl) titleEl.textContent = title;
  if (descEl) descEl.textContent = description;
  if (confirmBtn) {
    confirmBtn.textContent = confirmText;
    confirmBtn.className = isDanger ? 'btn-danger' : 'btn-primary';
  }
  if (iconBox) {
    iconBox.classList.toggle('is-accent', !isDanger);
  }

  confirmModalCallback = onConfirm;
  modal.hidden = false;
}

function closeConfirmModal() {
  const modal = document.getElementById('confirm-modal');
  if (modal) modal.hidden = true;
  confirmModalCallback = null;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'is-error' : ''}`;
  toast.innerHTML = `
    <i data-lucide="${type === 'error' ? 'alert-circle' : 'check-circle-2'}"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  refreshLucideIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

function toLocalISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayISODate() {
  return toLocalISODate(new Date());
}

function formatDisplayDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

function formatShortDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(y, m - 1, d));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ==========================================================================
   12. FLOATING REST TIMER (COUNTDOWN + AUDIO + VIBRATION + AUTO-SAVE PRESET)
   ========================================================================== */
const TIMER_PREF_KEY = 'replog_timer_pref_v1';

const timerState = {
  totalSeconds: 60,
  remainingSeconds: 60,
  isRunning: false,
  intervalId: null,
};

function setupRestTimer() {
  const widget = document.getElementById('rest-timer-widget');
  const expandBtn = document.getElementById('btn-timer-expand');
  const minimizeBtn = document.getElementById('btn-timer-minimize');
  const bodyEl = document.getElementById('rest-timer-body');
  const toggleBtn = document.getElementById('btn-timer-toggle');
  const resetBtn = document.getElementById('btn-timer-reset');
  const minusBtn = document.getElementById('btn-timer-minus');
  const plusBtn = document.getElementById('btn-timer-plus');

  if (!widget) return;

  // Muat durasi preset terakhir jika ada di LocalStorage
  const savedSeconds = Number(localStorage.getItem(TIMER_PREF_KEY));
  if (savedSeconds && savedSeconds >= 5) {
    timerState.totalSeconds = savedSeconds;
    timerState.remainingSeconds = savedSeconds;
    document.querySelectorAll('[data-timer-preset]').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.timerPreset) === savedSeconds);
    });
  }

  // Buka panel timer penuh
  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      widget.classList.remove('is-minimized');
      expandBtn.hidden = true;
      if (bodyEl) bodyEl.hidden = false;
    });
  }

  // Perkecil timer menjadi pil ringkas
  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', () => {
      widget.classList.add('is-minimized');
      if (bodyEl) bodyEl.hidden = true;
      if (expandBtn) expandBtn.hidden = false;
    });
  }

  // Tombol preset durasi cepat (30d, 60d, 90d, 2m)
  document.querySelectorAll('[data-timer-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-timer-preset]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');

      stopRestTimer();
      const secs = Number(btn.dataset.timerPreset) || 60;
      timerState.totalSeconds = secs;
      timerState.remainingSeconds = secs;
      localStorage.setItem(TIMER_PREF_KEY, String(secs));
      updateRestTimerUI();
    });
  });

  // Tombol Mulai / Jeda
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      if (timerState.isRunning) {
        stopRestTimer();
      } else {
        startRestTimer();
      }
    });
  }

  // Tombol Reset ke durasi awal
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      stopRestTimer();
      timerState.remainingSeconds = timerState.totalSeconds;
      updateRestTimerUI();
    });
  }

  // Kurangi 15 detik
  if (minusBtn) {
    minusBtn.addEventListener('click', () => {
      timerState.remainingSeconds = Math.max(5, timerState.remainingSeconds - 15);
      if (!timerState.isRunning) {
        timerState.totalSeconds = timerState.remainingSeconds;
        localStorage.setItem(TIMER_PREF_KEY, String(timerState.totalSeconds));
      }
      updateRestTimerUI();
    });
  }

  // Tambah 15 detik
  if (plusBtn) {
    plusBtn.addEventListener('click', () => {
      timerState.remainingSeconds += 15;
      if (timerState.remainingSeconds > timerState.totalSeconds) {
        timerState.totalSeconds = timerState.remainingSeconds;
      }
      if (!timerState.isRunning) {
        localStorage.setItem(TIMER_PREF_KEY, String(timerState.totalSeconds));
      }
      updateRestTimerUI();
    });
  }

  updateRestTimerUI();
}

function startRestTimer() {
  if (timerState.isRunning) return;

  if (timerState.remainingSeconds <= 0) {
    timerState.remainingSeconds = timerState.totalSeconds;
  }

  timerState.isRunning = true;
  updateRestTimerUI();

  timerState.intervalId = setInterval(() => {
    timerState.remainingSeconds -= 1;

    if (timerState.remainingSeconds <= 0) {
      timerState.remainingSeconds = 0;
      stopRestTimer();
      triggerTimerFinishedAlert();
    }

    updateRestTimerUI();
  }, 1000);
}

function stopRestTimer() {
  timerState.isRunning = false;
  if (timerState.intervalId) {
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
  }
  updateRestTimerUI();
}

function updateRestTimerUI() {
  const widget = document.getElementById('rest-timer-widget');
  const displayEl = document.getElementById('timer-display-text');
  const pillTextEl = document.getElementById('timer-pill-text');
  const statusEl = document.getElementById('timer-status-label');
  const toggleBtn = document.getElementById('btn-timer-toggle');
  const ringEl = document.getElementById('timer-ring-progress');

  const mins = String(Math.floor(timerState.remainingSeconds / 60)).padStart(2, '0');
  const secs = String(timerState.remainingSeconds % 60).padStart(2, '0');
  const formatted = `${mins}:${secs}`;

  if (displayEl) displayEl.textContent = formatted;
  if (pillTextEl) {
    pillTextEl.textContent = timerState.isRunning
      ? `Istirahat: ${formatted}`
      : `Rest Timer (${formatted})`;
  }
  if (widget) widget.classList.toggle('is-running', timerState.isRunning);

  if (statusEl) {
    if (timerState.remainingSeconds === 0) statusEl.textContent = 'Selesai!';
    else if (timerState.isRunning) statusEl.textContent = 'Berjalan...';
    else statusEl.textContent = 'Siap';
  }

  if (toggleBtn) {
    toggleBtn.innerHTML = timerState.isRunning
      ? `<i data-lucide="pause"></i><span>Jeda</span>`
      : `<i data-lucide="play"></i><span>Mulai</span>`;
  }

  if (ringEl) {
    const circumference = 326.73; // Keliling lingkaran SVG (2 * PI * 52)
    const ratio =
      timerState.totalSeconds > 0 ? timerState.remainingSeconds / timerState.totalSeconds : 0;
    ringEl.style.strokeDashoffset = circumference * (1 - ratio);
  }

  refreshLucideIcons();
}

function triggerTimerFinishedAlert() {
  showToast('Waktu istirahat selesai! Lanjut ke set berikutnya.', 'success');

  // Getar di HP jika didukung browser
  if ('vibrate' in navigator) {
    navigator.vibrate([200, 100, 200]);
  }

  // Bunyi beep 2 kali menggunakan Web Audio API (tanpa butuh file .mp3 / internet)
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    [0, 0.22].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime + delay);
      gain.gain.setValueAtTime(0.15, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.18);
    });
  } catch (err) {
    // Abaikan jika perangkat memblokir suara otomatis
  }
}