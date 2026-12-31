// The first tab remains readable by the original single-sheet importer.
const STUDENT_COLUMNS = ['班級', '座號', '學號', '姓名', '幹部', '小老師', '位置座標', '預先綁定', '英文姓名'];
const RULE_COLUMNS = ['學生A學號', '學生A座號', '學生A姓名', '學生B學號', '學生B座號', '學生B姓名'];
const PRINT_LAYOUTS = new Map([
  ['landscape', '橫式'], ['portrait', '直式'], ['portrait-summary', '直式綜合版']
]);

function workbookText(value) {
  return String(value ?? '').trim();
}

function studentReference(student) {
  return [student.studentId, student.seat, student.name].map(workbookText);
}

// Never use the row index as identity. Empty rows are omitted and users may
// sort the student sheet in Excel before loading the file again.
function resolveRuleStudent(roster, reference, row) {
  const [id, seat, name] = reference.map(workbookText);
  const matches = [];
  roster.forEach((student, index) => {
    const [otherId, otherSeat, otherName] = studentReference(student);
    if (id ? otherId === id : (seat || name) && (!seat || seat === otherSeat) && (!name || name === otherName)) {
      matches.push(index);
    }
  });
  if (matches.length !== 1) {
    throw new Error('相鄰限制第 ' + row + ' 列無法唯一辨識「' + (id || seat || name || '空白') + '」，請核對學號、座號及姓名。');
  }
  return matches[0];
}

function seatWorkbookTabs(blank = false) {
  const rows = [STUDENT_COLUMNS.slice()];
  const rules = [RULE_COLUMNS.slice()];
  const yesNo = value => value ? '是' : '否';
  const settings = blank ? {
    seatRows: '6', seatCols: '6', podiumPosition: 'bottom', homeroomTeacher: '',
    pdfIncludeDate: true, pdfOrientation: 'portrait-summary', avoidPreviousSeat: false, showEnglishName: false
  } : collectClassData().settings;
  const config = [
    ['設定項目', '設定值'],
    ['座位排數', Number(settings.seatRows)],
    ['座位列數', Number(settings.seatCols)],
    ['講台位置', settings.podiumPosition === 'top' ? '上' : '下'],
    ['導師姓名', settings.homeroomTeacher],
    ['顯示日期', yesNo(settings.pdfIncludeDate)],
    ['顯示英文姓名', yesNo(settings.showEnglishName)],
    ['匯出版面', PRINT_LAYOUTS.get(settings.pdfOrientation)],
    ['避開原座位', yesNo(settings.avoidPreviousSeat)],
    ['斜角也算相鄰', yesNo(!blank && includeDiagonals)]
  ];
  if (!blank) {
    const roster = students.filter(isStudentDataRow);
    for (const student of roster) {
      rows.push([student.class, student.seat, student.studentId, student.name,
        getOfficerDisplay(student), getAssistantDisplay(student), student.position, student.prebound ? '是' : '', student.englishName || '']);
    }
    for (const index of [...lockedEmptySeats].sort((a, b) => a - b)) {
      config.push(['鎖定空位', getSeatCoordinateFromIndex(index, gridCols).label]);
    }
    for (const label of parkedLocks) config.push(['暫存鎖定空位', label]);
    for (const pair of separationPairs) {
      const references = pair.map(i => {
        const student = students[i];
        const ref = studentReference(student);
        if (roster[resolveRuleStudent(roster, ref, rules.length + 1)] !== student) {
          throw new Error('請先補齊限制對象的學號或座號。');
        }
        return ref;
      });
      rules.push(references.flat());
    }
  }
  if (blank || !lockedEmptySeats.size) config.push(['鎖定空位', '']);
  return [
    { name: '學生資料', rows, widths: [12, 10, 19, 18, 26, 26, 14, 14, 30] },
    { name: '座位設定', rows: config, widths: [22, 26] },
    { name: '相鄰限制', rows: rules, widths: [19, 15, 18, 19, 15, 18] }
  ];
}

function createSeatWorkbook(blank) {
  const book = XLSX.utils.book_new();
  for (const { name, rows, widths } of seatWorkbookTabs(blank)) {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = widths.map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  }
  return book;
}

function readSeatWorkbook(book) {
  function readTab(name) {
    const sheet = book.Sheets[name];
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false, blankrows: false });
  }
  const first = book.SheetNames.includes('學生資料') ? '學生資料' : book.SheetNames[0];
  importXlsxData(readTab(first), readTab('座位設定'), readTab('相鄰限制'));
}

function readSeatSettings(rows, roster) {
  const fields = new Map();
  const locks = [];
  if (rows.length && (workbookText(rows[0][0]) !== '設定項目' || workbookText(rows[0][1]) !== '設定值')) {
    throw new Error('座位設定的首列應為「設定項目」與「設定值」。');
  }
  for (const row of rows.slice(1)) {
    const key = workbookText(row[0]), value = workbookText(row[1]);
    if (!value) continue;
    if (key === '鎖定空位' || key === '暫存鎖定空位') {
      const p = parsePositionCoordinate(value);
      if (!p || p.row > 20 || p.col > 20) throw new Error('鎖定空位座標無效：' + value);
      locks.push({ ...p, parked: key === '暫存鎖定空位' });
      continue;
    }
    if (fields.has(key)) throw new Error('座位設定重複：' + key);
    fields.set(key, value);
  }

  function parseFlag(key, fallback) {
    if (!fields.has(key)) return fallback;
    const value = fields.get(key).toLowerCase();
    if (['是', '1', 'true', 'yes'].includes(value)) return true;
    if (['否', '0', 'false', 'no'].includes(value)) return false;
    throw new Error('「' + key + '」請填是或否。');
  }
  const positions = roster.map(s => parsePositionCoordinate(s.position)).filter(Boolean)
    .concat(locks.filter(p => !p.parked));
  function dimension(key, axis) {
    // Older files store positions but no dimensions.
    const n = fields.has(key) ? Number(fields.get(key)) : Math.max(6, ...positions.map(p => p[axis]));
    if (!Number.isInteger(n) || n < 1 || n > 20) throw new Error(key + '須為 1 到 20 的整數。');
    return n;
  }
  const height = dimension('座位排數', 'row');
  const width = dimension('座位列數', 'col');
  const podium = fields.get('講台位置') || '下';
  if (!['上', '下', '講台在上', '講台在下'].includes(podium)) throw new Error('講台位置請填上或下。');
  const layoutName = fields.get('匯出版面') || '直式綜合版';
  const layout = [...PRINT_LAYOUTS].find(([, name]) => name === layoutName);
  if (!layout) throw new Error('匯出版面無效：' + layoutName);
  const active = new Set(), parked = new Set();
  for (const p of locks) {
    if (p.row <= height && p.col <= width) active.add((p.row - 1) * width + p.col);
    else if (p.parked) parked.add(p.label);
    else throw new Error('鎖定空位超出座位範圍：' + p.label);
  }
  return {
    settings: {
      seatRows: String(height), seatCols: String(width),
      podiumPosition: podium.endsWith('上') ? 'top' : 'bottom',
      homeroomTeacher: fields.get('導師姓名') || '',
      pdfIncludeDate: parseFlag('顯示日期', true), pdfOrientation: layout[0],
      showEnglishName: parseFlag('顯示英文姓名', false),
      avoidPreviousSeat: parseFlag('避開原座位', false)
    },
    lockedEmptySeats: [...active], parkedLocks: [...parked],
    includeDiagonals: parseFlag('斜角也算相鄰', false)
  };
}

function readSeatRules(rows, roster) {
  if (!rows.length) return [];
  const header = rows[0].map(workbookText);
  const columns = RULE_COLUMNS.map(key => header.indexOf(key));
  if (columns.includes(-1)) throw new Error('相鄰限制欄位不完整，請使用範本的標題列。');
  const pairs = [], seen = new Set();
  for (const [i, row] of rows.entries()) {
    if (i === 0 || row.every(value => !workbookText(value))) continue;
    const cells = columns.map(col => row[col]);
    const a = resolveRuleStudent(roster, cells.slice(0, 3), i + 1);
    const b = resolveRuleStudent(roster, cells.slice(3), i + 1);
    if (a === b) throw new Error('相鄰限制第 ' + (i + 1) + ' 列須為不同學生。');
    const pair = [Math.min(a, b), Math.max(a, b)];
    if (!seen.has(pair.join(','))) pairs.push(pair);
    seen.add(pair.join(','));
  }
  return pairs;
}
