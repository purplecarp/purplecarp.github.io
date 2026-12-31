// Position rules are indexed by roster order, never by sortable seat numbers.
let separationPairs = [];
let includeDiagonals = false;
let parkedLocks = [];
let gridRows = 6;
let gridCols = 6;
const undoStack = [];
const redoStack = [];
const seatHistory = [];
const HISTORY_LIMIT = 30;
let lastState = null;

function studentLabel(student) {
  return [student.seat, student.name].filter(Boolean).join(' ') || '未命名學生';
}

function adjacent(a, b, diagonal = includeDiagonals) {
  if (!a || !b) return false;
  const dy = Math.abs(a.row - b.row);
  const dx = Math.abs(a.col - b.col);
  return diagonal ? Math.max(dx, dy) === 1 : dx + dy === 1;
}

function seatProblems(list = students, rows = gridRows, cols = gridCols,
                      locks = lockedEmptySeats, pairs = separationPairs) {
  const errors = [];
  const occupied = new Map();
  const positions = list.map(student => {
    const position = parsePositionCoordinate(student.position);
    const name = studentLabel(student);
    if (!student.position && !student.prebound) return null;
    if (!isStudentDataRow(student)) errors.push('空白學生列不能指定座位');
    if (!position || position.row > rows || position.col > cols) {
      errors.push(name + ' 的位置無效或超出座位範圍');
      return null;
    }
    if (locks.has((position.row - 1) * cols + position.col)) {
      errors.push(name + ' 的位置 ' + position.label + ' 已鎖定為空位');
    }
    if (occupied.has(position.label)) {
      errors.push(occupied.get(position.label) + ' 和 ' + name + ' 的位置重複（' + position.label + '）');
    }
    occupied.set(position.label, name);
    return position;
  });
  for (const [a, b] of pairs) {
    if (adjacent(positions[a], positions[b])) {
      errors.push(studentLabel(list[a]) + ' 和 ' + studentLabel(list[b]) + ' 不可相鄰');
    }
  }
  return errors;
}

function canChangePositions(next) {
  const existing = new Set(seatProblems());
  const errors = seatProblems(next).filter(error => !existing.has(error));
  if (!errors.length) return true;
  alert(errors.join('\n'));
  return false;
}

function checkSeatExport() {
  const errors = seatProblems();
  if (errors.length) {
    alert('請先修正座位衝突：\n' + errors.join('\n'));
    return false;
  }
  const active = students.filter(isStudentDataRow);
  if (!active.length) {
    alert('請先新增或匯入學生資料。');
    return false;
  }
  const missing = active.filter(s => !s.position);
  return !missing.length || confirm('有 ' + missing.length + ' 位學生尚未安排座位：' +
    missing.map(studentLabel).join('、') + '。仍要匯出嗎？');
}

function resizeGrid() {
  const rowInput = document.getElementById('seatRows');
  const colInput = document.getElementById('seatCols');
  const rows = Number(rowInput.value);
  const cols = Number(colInput.value);
  let warning = '';
  if (![rows, cols].every(n => Number.isInteger(n) && n >= 1 && n <= 20)) {
    warning = '排數與列數須為 1 到 20 的整數。';
  } else if (students.some(student => {
    const p = parsePositionCoordinate(student.position);
    return p && p.row <= gridRows && p.col <= gridCols && (p.row > rows || p.col > cols);
  })) {
    warning = '縮小後有學生會超出範圍，請先移動學生或清空座位。';
  }
  if (warning) {
    rowInput.value = gridRows;
    colInput.value = gridCols;
    alert(warning);
    return;
  }
  const labels = new Set(parkedLocks);
  for (const index of lockedEmptySeats) labels.add(getSeatCoordinateFromIndex(index, gridCols).label);
  parkedLocks = [];
  lockedEmptySeats.clear();
  for (const label of labels) {
    const p = parsePositionCoordinate(label);
    if (p.row > rows || p.col > cols) parkedLocks.push(label);
    else lockedEmptySeats.add((p.row - 1) * cols + p.col);
  }
  gridRows = rows;
  gridCols = cols;
  selectedSeat = firstSwapSeat = null;
  updateEmptySeatLockUi();
  updateSwapModeUi();
  renderSeatGrid();
  markExportDirty('調整座位設定');
}

function addSeparationPair() {
  const left = document.getElementById('ruleLeft').value;
  const right = document.getElementById('ruleRight').value;
  if (left === '' || right === '' || left === right) return alert('請選擇兩位不同的學生。');
  const pair = [Number(left), Number(right)].sort((a, b) => a - b);
  if (separationPairs.some(([a, b]) => a === pair[0] && b === pair[1])) return alert('這組學生已有限制。');
  separationPairs.push(pair);
  renderPlanner();
  markExportDirty('新增相鄰限制');
}

function setDiagonalRule(value) {
  includeDiagonals = value;
  renderPlanner();
  markExportDirty('變更相鄰範圍');
}

function renderPlanner() {
  const message = document.getElementById('seatStatus');
  if (!message) return;
  const errors = seatProblems();
  const active = students.filter(isStudentDataRow);
  const missing = active.filter(s => !s.position).length;
  message.classList.toggle('has-errors', !!errors.length);
  message.textContent = errors.length ? errors.join('、') :
    (active.length ? '已安排 ' + (active.length - missing) + ' / ' + active.length + ' 人' +
      (missing ? '　待安排 ' + missing + ' 人' : '') : '尚未匯入名單');
  for (const id of ['ruleLeft', 'ruleRight']) {
    const select = document.getElementById(id);
    const previous = select.value;
    select.replaceChildren(new Option(id === 'ruleLeft' ? '學生 A' : '學生 B', ''));
    students.map((student, index) => ({ student, index })).filter(x => isStudentDataRow(x.student))
      .sort((a, b) => String(a.student.seat).localeCompare(String(b.student.seat), 'zh-TW', { numeric: true }))
      .forEach(({ student, index }) => select.add(new Option(studentLabel(student), index)));
    select.value = previous;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  document.getElementById('diagonalRule').checked = includeDiagonals;
  document.getElementById('ruleCount').textContent = separationPairs.length;
  const list = document.getElementById('ruleList');
  list.replaceChildren();
  const grid = document.getElementById('seatGrid');
  grid.querySelectorAll('.rule-conflict').forEach(cell => cell.classList.remove('rule-conflict'));
  separationPairs.forEach(([a, b], i) => {
    const item = document.createElement('li');
    const label = studentLabel(students[a]) + ' 與 ' + studentLabel(students[b]);
    item.textContent = label;
    if (adjacent(parsePositionCoordinate(students[a].position), parsePositionCoordinate(students[b].position))) {
      for (const i of [a, b]) {
        const p = parsePositionCoordinate(students[i].position);
        if (p.row <= gridRows && p.col <= gridCols) grid.children[(p.row - 1) * gridCols + p.col - 1]?.classList.add('rule-conflict');
      }
      item.className = 'text-danger';
      item.textContent += '（目前相鄰）';
    }
    const remove = document.createElement('button');
    remove.className = 'btn btn-xs btn-default';
    remove.textContent = '移除';
    remove.setAttribute('aria-label', '移除 ' + label + ' 的限制');
    remove.onclick = () => {
      separationPairs.splice(i, 1);
      renderPlanner();
      markExportDirty('移除相鄰限制');
    };
    item.appendChild(remove);
    list.appendChild(item);
  });
}

// Place constrained students first. Only commit a complete solution. Bound the
// search so an impossible, densely constrained class cannot freeze the page.
function arrangeWithRules(moving, coordinates, random, avoidPrevious) {
  const links = new Map();
  for (const [a, b] of separationPairs) {
    const x = students[a], y = students[b];
    if (!isStudentDataRow(x) || !isStudentDataRow(y)) continue;
    if (!links.has(x)) links.set(x, []);
    if (!links.has(y)) links.set(y, []);
    links.get(x).push(y);
    links.get(y).push(x);
    if (x.prebound && y.prebound && adjacent(parsePositionCoordinate(x.position), parsePositionCoordinate(y.position))) {
      alert(studentLabel(x) + ' 和 ' + studentLabel(y) + ' 已綁定在相鄰位置，請先調整綁定。');
      return null;
    }
  }
  const constrained = moving.filter(s => links.has(s));
  const other = moving.filter(s => !links.has(s));
  const places = new Map(coordinates.map(label => [label, parsePositionCoordinate(label)]));
  const placed = new Map(students.filter(s => s.prebound).map(s => [s, parsePositionCoordinate(s.position)]));
  const used = new Set();
  const candidates = new Map(constrained.map(student => {
    const start = moving.indexOf(student);
    const order = random ? getShuffledCopy(coordinates) : coordinates.slice(start).concat(coordinates.slice(0, start));
    return [student, order.filter(label => !avoidPrevious || label !== parsePositionCoordinate(student.position)?.label)];
  }));
  constrained.sort((a,b) => links.get(b).length - links.get(a).length);
  let budget = 150000;
  function search(index) {
    if (index === constrained.length) {
      const free = coordinates.filter(label => !used.has(label));
      const result = random ? buildRandomSeatAssignment(other, free, avoidPrevious)
        : new Map(other.map((student, i) => [student, free[i]]));
      if (result) constrained.forEach(s => result.set(s, placed.get(s).label));
      return result;
    }
    const student = constrained[index];
    for (const label of candidates.get(student)) {
      if (--budget < 0) break;
      const position = places.get(label);
      if (used.has(label) || links.get(student).some(s => adjacent(position, placed.get(s)))) continue;
      placed.set(student, position);
      used.add(label);
      const result = search(index + 1);
      if (result) return result;
      placed.delete(student);
      used.delete(label);
    }
    return null;
  }
  const result = search(0);
  if (!result) alert('未找到符合相鄰限制與座位設定的安排，原座位已保留。請調整限制、增加座位或再試一次。');
  return result;
}

function currentSnapshot() {
  const { savedAt, ...state } = collectClassData();
  return state;
}

// The original layout uses student object identities. Keep an index-based
// copy for this page's undo stack without duplicating it in persisted history.
const originalLayouts = new WeakMap();
function rememberState(snapshot) {
  lastState = snapshot;
  if (!originalSeatState) return;
  const { studentStates, ...settings } = originalSeatState;
  originalLayouts.set(snapshot, { settings, seats: students.map(student => studentStates.get(student)) });
}

function startSeatHistory() {
  rememberState(currentSnapshot());
  renderHistory();
}

function archiveState(data, title) {
  seatHistory.unshift({ data, title, time: new Date().toISOString() });
  seatHistory.length = Math.min(seatHistory.length, HISTORY_LIMIT);
}

function recordChange(title) {
  if (!lastState || applyingClassData) return;
  const next = currentSnapshot();
  if (JSON.stringify(next) === JSON.stringify(lastState)) return;
  undoStack.push(lastState);
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
  if (title && lastState.students.some(isStudentDataRow)) archiveState(lastState, title + '前');
  rememberState(next);
  renderHistory();
}

function loadSnapshot(state) {
  applyClassData(validateClassData(state));
  const original = originalLayouts.get(state);
  if (original) {
    originalSeatState = { ...original.settings,
      studentStates: new Map(students.map((student, i) => [student, original.seats[i]])) };
  }
  rememberState(currentSnapshot());
  renderHistory();
  saveClassDataNow();
}

function stepHistory(backward) {
  const from = backward ? undoStack : redoStack;
  const to = backward ? redoStack : undoStack;
  if (!from.length) return;
  to.push(lastState);
  loadSnapshot(from.pop());
}

function saveNamedHistory() {
  if (!students.some(isStudentDataRow)) return alert('請先新增或匯入學生。');
  const title = prompt('為目前座位命名', '座位表 ' + new Date().toLocaleDateString('zh-TW'));
  if (title === null) return;
  archiveState(currentSnapshot(), title.trim().slice(0, 60) || '手動儲存');
  renderHistory();
  saveClassDataNow();
}

function restoreHistory() {
  const item = seatHistory[document.getElementById('historySelect').value];
  if (!item || !confirm('還原「' + item.title + '」的完整名單、座位、限制與設定？可按上一步復原。')) return;
  undoStack.push(lastState);
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
  if (lastState.students.some(isStudentDataRow)) archiveState(lastState, '還原紀錄前');
  loadSnapshot(item.data);
}

function deleteHistory() {
  const index = document.getElementById('historySelect').value;
  if (!seatHistory[index] || !confirm('確定刪除這份紀錄？此動作無法復原。')) return;
  seatHistory.splice(Number(index), 1);
  renderHistory();
  saveClassDataNow();
}

function renderHistory() {
  const select = document.getElementById('historySelect');
  if (!select) return;
  document.getElementById('undoSeat').disabled = !undoStack.length;
  document.getElementById('redoSeat').disabled = !redoStack.length;
  document.getElementById('historyCount').textContent = seatHistory.length;
  select.replaceChildren();
  if (!seatHistory.length) select.add(new Option('尚無紀錄', ''));
  seatHistory.forEach(({ data, time, title }, index) => {
    const active = data.students.filter(isStudentDataRow);
    const name = active.find(student => student.class)?.class || '';
    const stamp = new Date(time).toLocaleString('zh-TW', { hour12: false });
    select.add(new Option([stamp, title, name, active.length + ' 人'].filter(Boolean).join(' · '), index));
  });
  for (const id of ['historySelect', 'restoreHistory', 'deleteHistory']) {
    document.getElementById(id).disabled = !seatHistory.length;
  }
}

function seatShortcuts(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing ||
      event.target.closest('input, textarea, select, [contenteditable], .role-modal') ||
      document.querySelector('.role-modal.open')) return;
  const key = event.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  event.preventDefault();
  stepHistory(key === 'z' && !event.shiftKey);
}

function initializeSeatDrag() {
  const grid = document.getElementById('seatGrid');
  let origin = null, target = null, pointerId = null;
  const cellOf = node => node?.closest?.('.seat-cell');
  function begin(cell) {
    if (!cell?.draggable || isSwapMode || isEmptySeatLockMode) return false;
    origin = cell;
    origin.classList.add('drag-source');
    return true;
  }
  function highlight(cell) {
    target?.classList.remove('drop-target');
    target = cell && grid.contains(cell) && cell !== origin ? cell : null;
    target?.classList.add('drop-target');
  }
  function finish(commit) {
    const first = Number(origin?.dataset.seat);
    const second = Number(target?.dataset.seat);
    origin?.classList.remove('drag-source');
    highlight(null);
    origin = pointerId = null;
    if (commit && first && second && swapSeatAssignments(first, second)) {
      selectedSeat = selectedStudentIndex = null;
      renderStudentTable();
    }
  }
  grid.addEventListener('dragstart', event => {
    if (!begin(cellOf(event.target))) return event.preventDefault();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', origin.dataset.seat);
  });
  grid.addEventListener('dragover', event => {
    if (!origin) return;
    event.preventDefault();
    highlight(cellOf(event.target));
  });
  grid.addEventListener('drop', event => {
    if (!origin) return;
    event.preventDefault();
    highlight(cellOf(event.target));
    finish(true);
  });
  grid.addEventListener('dragend', () => finish(false));
  grid.addEventListener('pointerdown', event => {
    if (!event.target.closest('.drag-grip') || !begin(cellOf(event.target))) return;
    event.preventDefault();
    pointerId = event.pointerId;
    grid.setPointerCapture(pointerId);
  });
  grid.addEventListener('pointermove', event => {
    if (event.pointerId === pointerId) highlight(cellOf(document.elementFromPoint(event.clientX, event.clientY)));
  });
  grid.addEventListener('pointerup', event => {
    if (event.pointerId === pointerId) {
      highlight(cellOf(document.elementFromPoint(event.clientX, event.clientY)));
      finish(true);
    }
  });
  grid.addEventListener('pointercancel', event => {
    if (event.pointerId === pointerId) finish(false);
  });
  grid.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointerId) finish(false);
  });
}
