/* Save class data in this browser after each operation when retention is enabled. */
const CLASS_DATA_KEY = 'purplecarp.seat-layout.data.v1';
const CLASS_RETENTION_KEY = 'purplecarp.seat-layout.retain.v1';
const CLASS_SETTING_IDS = ['seatRows', 'seatCols', 'podiumPosition', 'homeroomTeacher', 'pdfIncludeDate', 'pdfOrientation', 'avoidPreviousSeat', 'showEnglishName'];
let classStorageErrorShown = false;
let classStorageReady = false;
let applyingClassData = false;
let classStorageReadFailed = false;
let lastStoredValue = null;
let lastSavedContent = null;

function escapeClassText(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
}
function reportClassStorageError(message) {
  if (classStorageErrorShown) return;
  classStorageErrorShown = true;
  alert(message);
}
function classRetentionEnabled() {
  return document.getElementById('retainClassData').checked;
}
function collectClassData() {
  const settings = {};
  CLASS_SETTING_IDS.forEach(id => {
    const input = document.getElementById(id);
    settings[id] = input.type === 'checkbox' ? input.checked : input.value;
  });
  return {format: 'purplecarp-seat-layout', version: 1, savedAt: new Date().toISOString(),
    students: students.map(student => {
      const record = ensureStudentShape(student);
      ['class', 'seat', 'position', 'studentId', 'name', 'englishName', 'officer', 'assistant'].forEach(field => {
        record[field] = String(record[field] ?? '');
      });
      return record;
    }), settings, lockedEmptySeats: [...lockedEmptySeats], parkedLocks: [...parkedLocks],
    separationPairs: separationPairs.map(pair => [...pair]), includeDiagonals};
}
function validateClassData(data) {
  const invalid = () => { throw new Error('本機資料格式或內容不正確。'); };
  if (!data || data.format !== 'purplecarp-seat-layout' || data.version !== 1 ||
      !Array.isArray(data.students) || data.students.length > 5000 ||
      !data.settings || !Array.isArray(data.lockedEmptySeats)) invalid();
  const settings = {};
  CLASS_SETTING_IDS.forEach(id => {
    const value = id === 'showEnglishName' && data.settings[id] === undefined
      ? false : data.settings[id];
    const input = document.getElementById(id);
    if (input.type === 'checkbox') {
      if (typeof value !== 'boolean') invalid();
    } else if (typeof value !== 'string' || value.length > 1000) invalid();
    if (['seatRows', 'seatCols'].includes(id) &&
        (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 20)) invalid();
    if (input.tagName === 'SELECT' && !Array.from(input.options).some(option => option.value === value)) invalid();
    settings[id] = value;
  });
  const records = data.students.map(record => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) invalid();
    const clean = {};
    ['class', 'seat', 'position', 'studentId', 'name', 'englishName', 'officer', 'assistant'].forEach(field => {
      const value = record[field] ?? '';
      if (typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) invalid();
      if (String(value).length > 10000) invalid();
      clean[field] = String(value);
    });
    if (!Array.isArray(record.officers) || record.officers.some(value => typeof value !== 'string' || value.length > 1000) ||
        typeof record.prebound !== 'boolean') invalid();
    clean.officers = record.officers;
    clean.prebound = record.prebound;
    return ensureStudentShape(clean);
  });
  // Locks outside a temporarily smaller grid remain available when it grows again.
  if (data.lockedEmptySeats.some(seat => !Number.isInteger(seat) || seat < 1 || seat > 400)) invalid();
  const pairs = data.separationPairs ?? [];
  const parked = data.parkedLocks ?? [];
  if (!Array.isArray(pairs) || pairs.some(pair => !Array.isArray(pair) || pair.length !== 2 ||
      pair[0] === pair[1] || pair.some(i => !Number.isInteger(i) || !records[i]))) invalid();
  if (!Array.isArray(parked) || parked.some(label => {
    const p = parsePositionCoordinate(label);
    return !p || p.row > 20 || p.col > 20;
  })) invalid();
  return {format: data.format, version: data.version, students: records, settings,
    lockedEmptySeats: [...data.lockedEmptySeats], parkedLocks: [...parked],
    separationPairs: pairs.map(pair => [...pair]), includeDiagonals: data.includeDiagonals === true};
}
function applyClassData(data) {
  applyingClassData = true;
  try {
    students = data.students;
    CLASS_SETTING_IDS.forEach(id => {
      const input = document.getElementById(id);
      if (input.type === 'checkbox') input.checked = data.settings[id];
      else input.value = data.settings[id];
    });
    gridRows = Number(data.settings.seatRows);
    gridCols = Number(data.settings.seatCols);
    separationPairs = data.separationPairs;
    includeDiagonals = data.includeDiagonals;
    parkedLocks = data.parkedLocks;
    lockedEmptySeats.clear();
    data.lockedEmptySeats.forEach(seat => lockedEmptySeats.add(seat));
    selectedStudentIndex = null;
    selectedSeat = null;
    firstSwapSeat = null;
    isSwapMode = false;
    isEmptySeatLockMode = false;
    originalSeatState = null;
    closeRoleAssignmentModal();
    updateSeatCount();
    renderStudentTable();
    updateSwapModeUi();
    updateEmptySeatLockUi();
    updatePdfLayoutNote();
    markExportDirty();
  } finally { applyingClassData = false; }
}
function saveClassDataNow() {
  if (!classStorageReady || applyingClassData || !classRetentionEnabled() || classStorageReadFailed) return;
  try {
    // Never replace a usable record with a transient invalid grid or stale tab.
    const snapshot = collectClassData();
    snapshot.settings.seatRows = String(gridRows);
    snapshot.settings.seatCols = String(gridCols);
    const content = JSON.stringify({ ...snapshot, savedAt: undefined, history: seatHistory });
    if (content === lastSavedContent) return;
    validateClassData(snapshot);
    if (localStorage.getItem(CLASS_DATA_KEY) !== lastStoredValue ||
        localStorage.getItem(CLASS_RETENTION_KEY) === 'false') {
      classStorageReadFailed = true;
      reportClassStorageError('其他分頁已變更班級資料，已暫停此分頁的儲存。請先匯出目前名單，再重新載入。');
      return;
    }
    const value = JSON.stringify({ ...snapshot, history: seatHistory });
    localStorage.setItem(CLASS_DATA_KEY, value);
    lastStoredValue = value;
    lastSavedContent = content;
    classStorageErrorShown = false;
  } catch (error) {
    reportClassStorageError('無法儲存班級資料，請檢查瀏覽器的網站儲存權限與可用空間。');
  }
}
function scheduleClassDataSave() {
  saveClassDataNow();
}
// Commit table keystrokes too, without rebuilding the focused input. The existing
// change handler still finalizes the edit and adds a blank row when needed.
function saveClassDataInput(event) {
  const input = event.target;
  if (input.closest && input.closest('#studentTableBody')) {
    const handler = input.getAttribute('onchange') || '';
    const match = handler.match(/^updateStudentField\((\d+), '(class|seat|studentId|name|englishName|position)', this\.value\)$/);
    if (match && students[Number(match[1])]) {
      const student = students[Number(match[1])];
      const field = match[2];
      // Seat and coordinate edits are transactions, validated together on change.
      if (field === 'seat' || field === 'position') return;
      student[field] = input.value;
      renderSeatGrid();
      isExportDirty = true;
      updateExportDirtyUi();
    }
  }
  if (input.id === 'seatRows' || input.id === 'seatCols') return;
  saveClassDataNow();
}
function initializeClassStorage() {
  let restored = false;
  try {
    const enabled = localStorage.getItem(CLASS_RETENTION_KEY) !== 'false';
    document.getElementById('retainClassData').checked = enabled;
    const raw = enabled ? localStorage.getItem(CLASS_DATA_KEY) : null;
    if (raw) {
      const data = JSON.parse(raw);
      // Older versions accepted invalid grid sizes and then rejected the whole class.
      let repaired = false;
      for (const key of ['seatRows', 'seatCols']) {
        const value = Number(data.settings?.[key]);
        if (typeof data.settings?.[key] === 'string' && (!Number.isInteger(value) || value < 1 || value > 20)) {
          data.settings[key] = String(Number.isFinite(value) && value > 0 ? Math.max(1, Math.min(20, Math.round(value))) : 6);
          repaired = true;
        }
      }
      const current = validateClassData(data);
      const history = data.history ?? [];
      lastStoredValue = raw;
      applyClassData(current);
      restored = true;
      if (repaired) alert('已修正舊版無效的座位排數或列數，並保留原名單。請確認座位範圍。');
      if (!Array.isArray(history)) throw new Error('無效的座位紀錄');
      for (const item of history.slice(0, HISTORY_LIMIT)) {
        if (typeof item.title !== 'string' || !Number.isFinite(Date.parse(item.time))) throw new Error('無效的座位紀錄');
        seatHistory.push({data: validateClassData(item.data), title: item.title, time: item.time});
      }
      if (!repaired) lastSavedContent = JSON.stringify({ ...currentSnapshot(), history: seatHistory });
    }
  } catch (error) {
    classStorageReadFailed = true;
    reportClassStorageError('無法讀取本機班級資料，已暫停自動儲存；可取消勾選後重新勾選，以重新儲存目前資料。');
  }
  classStorageReady = true;
  document.addEventListener('input', saveClassDataInput);
  document.addEventListener('change', saveClassDataNow);
  document.addEventListener('click', saveClassDataNow);
  function finishEditing() {
    if (document.activeElement?.closest('#studentTableBody')) document.activeElement.blur();
    saveClassDataNow();
  }
  window.addEventListener('pagehide', finishEditing);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') finishEditing();
  });
  return restored;
}
function changeClassDataRetention() {
  try {
    const enabled = classRetentionEnabled();
    if (!enabled) {
      if (localStorage.getItem(CLASS_DATA_KEY) !== lastStoredValue &&
          !confirm('本機有未載入或其他分頁更新的名單和歷次紀錄。仍要移除所有本機資料嗎？')) {
        document.getElementById('retainClassData').checked = true;
        return;
      }
      localStorage.removeItem(CLASS_DATA_KEY);
      lastStoredValue = null;
      lastSavedContent = null;
    }
    localStorage.setItem(CLASS_RETENTION_KEY, String(enabled));
    classStorageReadFailed = false;
    classStorageErrorShown = false;
    if (enabled) saveClassDataNow();
  } catch (error) {
    reportClassStorageError('無法變更本機儲存設定，請檢查瀏覽器的網站儲存權限。');
  }
}
