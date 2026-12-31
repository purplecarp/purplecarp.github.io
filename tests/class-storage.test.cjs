const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'seat-layout.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('let students = []'));
const storage = fs.readFileSync(path.join(root, 'js/class-storage.js'), 'utf8');
function setup(entries = new Map()) {
  const fields = {};
  const values = {seatRows:'6', seatCols:'6', podiumPosition:'bottom', homeroomTeacher:'', pdfOrientation:'landscape'};
  for (const [id,value] of Object.entries(values)) fields[id] = {value, type:'text', tagName:'INPUT'};
  for (const id of ['pdfIncludeDate','avoidPreviousSeat','retainClassData']) fields[id] = {checked:true,type:'checkbox',tagName:'INPUT'};
  fields.showEnglishName = {checked:false,type:'checkbox',tagName:'INPUT'};
  for (const [id, options] of Object.entries({podiumPosition:['top','bottom'],pdfOrientation:['landscape','portrait','portrait-summary']})) {
    Object.assign(fields[id], {tagName:'SELECT', options:options.map(value => ({value}))});
  }
  Object.values(fields).forEach(field => field.addEventListener = () => {});
  const alerts = [];
  const listeners = {};
  const context = vm.createContext({console, Blob, URL, setTimeout, clearTimeout,
    document:{getElementById:id=>fields[id], addEventListener:(type,handler)=>{listeners[type]=handler;}}, window:{addEventListener(){}},
    confirm:()=>true, alert:m=>alerts.push(m),
    localStorage:{getItem:key=>entries.get(key)??null, setItem:(key,value)=>entries.set(key,value), removeItem:key=>entries.delete(key)}});
  vm.runInContext(main, context);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/seat-planner.js'), 'utf8'), context);
  vm.runInContext(storage, context);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/seat-workbook.js'), 'utf8'), context);
  vm.runInContext('renderSeatGrid = renderStudentTable = updateSeatCount = updateSwapModeUi = updateEmptySeatLockUi = updatePdfLayoutNote = updateExportDirtyUi = closeRoleAssignmentModal = () => {};', context);
  return {run:code=>vm.runInContext(code,context), context, fields, entries, alerts, listeners};
}
test('default retention saves full class and restores in a new page', () => {
  const a=setup();
  assert.equal(a.run('initializeClassStorage()'),false);
  assert.equal(a.fields.retainClassData.checked,true);
  a.run("students = [ensureStudentShape({class:'701',name:'Amy',seat:'1',position:'1,1',prebound:true})]; lockedEmptySeats.add(2); saveClassDataNow();");
  assert.equal(a.entries.has('purplecarp.seat-layout.data.v1'),true);
  const b=setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.run('students[0].name'),'Amy');
  assert.equal(b.run('students[0].prebound'),true);
  assert.equal(b.run('lockedEmptySeats.has(2)'),true);
});
test('unchecking stops future saves and remembers opt-out without deleting screen data', () => {
  const a=setup(); a.run("initializeClassStorage(); students=[ensureStudentShape({name:'Amy'})]; saveClassDataNow(); document.getElementById('retainClassData').checked=false; changeClassDataRetention(); saveClassDataNow();");
  assert.equal(a.entries.has('purplecarp.seat-layout.data.v1'),false);
  assert.equal(a.run('students[0].name'),'Amy');
  const b=setup(a.entries); b.run('initializeClassStorage()');
  assert.equal(b.fields.retainClassData.checked,false);
});
test('invalid stored data is preserved rather than overwritten', () => {
  const a=setup(new Map([['purplecarp.seat-layout.data.v1','broken']]));
  a.run('initializeClassStorage(); saveClassDataNow();');
  assert.equal(a.entries.get('purplecarp.seat-layout.data.v1'),'broken');
});
test('each operation saves immediately and unfinished text edits survive reload', () => {
  const a=setup(); a.run("initializeClassStorage(); students=[ensureStudentShape({name:'Before'})];");
  const input={value:'After',closest:()=>true,getAttribute:()=>"updateStudentField(0, 'name', this.value)"};
  a.listeners.input({target:input});
  assert.equal(JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1')).students[0].name,'After');
  const b=setup(a.entries); b.run('initializeClassStorage()');
  assert.equal(b.run('students[0].name'),'After');
  a.fields.homeroomTeacher.value='Teacher';
  a.listeners.input({target:{}});
  assert.equal(JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1')).settings.homeroomTeacher,'Teacher');
  a.run('lockedEmptySeats.add(3)'); a.listeners.click();
  assert.deepEqual(JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1')).lockedEmptySeats,[3]);
  a.run('students[0].name="Final"; markExportDirty()');
  assert.equal(JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1')).students[0].name,'Final');
});
test('retention section contains only the heading and checked option', () => {
  const section=html.match(/<section[^>]*aria-labelledby="localDataTitle"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(section,/<h3 id="localDataTitle">/);
  assert.match(section,/<input id="retainClassData"[^>]*checked/);
  assert.doesNotMatch(section,/<button|<p|type="file"/);
});
test('storage failure reports one error without repeated alerts', () => {
  const a=setup(); a.run('initializeClassStorage();');
  a.context.localStorage.setItem=()=>{throw new Error('quota');};
  a.run('saveClassDataNow()');
  a.run('saveClassDataNow()');
  assert.equal(a.alerts.length,1);
});
test('student HTML text is escaped for restore rendering', () => {
  const a=setup();
  assert.equal(a.run(`escapeClassText('<img src=x onerror="bad">')`),'&lt;img src=x onerror=&quot;bad&quot;&gt;');
});

test('Excel numeric class and student ID survive saving and reloading', () => {
  const a=setup();
  a.run(`initializeClassStorage(); importXlsxData([
    ['班級','座號','學號','姓名','位置座標'],
    [701,1,123456,'Amy','1,1'],
    [701,2,234567,'Ben','1,2']
  ]);`);
  const saved=JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1'));
  assert.equal(saved.students[0].class,'701');
  assert.equal(saved.students[0].studentId,'123456');
  const b=setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.run('students[0].class'),'701');
  assert.equal(b.run('students[0].studentId'),'123456');
  assert.equal(b.run('students[1].position'),'1,2');
  assert.equal(b.alerts.length,0);
});
test('previously cached numeric records can still be restored', () => {
  const a=setup(); a.run("initializeClassStorage(); students=[ensureStudentShape({class:701,studentId:123456,name:'Amy'})];");
  const data=JSON.parse(a.run('JSON.stringify(collectClassData())'));
  data.students[0].class=701; data.students[0].studentId=123456;
  a.entries.set('purplecarp.seat-layout.data.v1',JSON.stringify(data));
  const b=setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.run('students[0].studentId'),'123456');
  assert.equal(b.alerts.length,0);
});
test('shrinking the grid keeps earlier locked seats across reloads', () => {
  const a=setup(); a.run('initializeClassStorage(); lockedEmptySeats.add(36);');
  a.fields.seatRows.value='2'; a.fields.seatCols.value='2';
  a.run('onLayoutConfigChange()');
  const b=setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.fields.seatRows.value,'2');
  assert.equal(b.run("parkedLocks.includes('6,6')"),true);
  b.fields.seatRows.value='6'; b.fields.seatCols.value='6';
  b.run('onLayoutConfigChange()');
  assert.equal(b.run('lockedEmptySeats.has(36)'),true);
  assert.equal(b.alerts.length,0);
});

function planner() {
  const app = setup();
  app.run(`initializeClassStorage();
    students = [ensureStudentShape({seat:'1',name:'Amy',position:'1,1'}),
      ensureStudentShape({seat:'2',name:'Ben',position:'1,2'}),
      ensureStudentShape({seat:'3',name:'Cal',position:'2,3'})];
    startSeatHistory(); saveClassDataNow();`);
  return app;
}

test('invalid, empty, conflicting and cancelled imports preserve the class', () => {
  const a = planner();
  const old = a.entries.get('purplecarp.seat-layout.data.v1');
  a.run("const header = ['班級','座號','學號','姓名','位置座標'];");
  for (const rows of [[], [['','','','','']], [[701,1,1,'X','21,1']],
      [[701,1,1,'X','1,1'],[701,2,2,'Y','1-1']], [[701,1,1,'X','3,3']]]) {
    a.context.confirm = () => false;
    a.run('importXlsxData([header, ...' + JSON.stringify(rows) + '])');
    assert.equal(a.run('students[0].name'), 'Amy');
    assert.equal(a.entries.get('purplecarp.seat-layout.data.v1'), old);
  }
  assert.equal(a.alerts.length, 4);
});

test('locked, invalid and occupied coordinates cannot displace a student', () => {
  const a = planner();
  a.run('lockedEmptySeats.add(3)');
  for (const label of ['1,2','1-3','7,1','invalid']) {
    a.run("updateStudentField(0,'position','" + label + "')");
    assert.equal(a.run('students[0].position'), '1,1');
  }
  assert.equal(a.run('swapSeatAssignments(1,3)'), false);
  assert.equal(a.run('undoStack.length'), 0);
  assert.equal(a.run('swapSeatAssignments(1,2)'), true);
  assert.equal(a.run('students[1].position'), '1,1');
  assert.equal(a.run('swapSeatAssignments(1,4)'), true);
  assert.equal(a.run('students[1].position'), '1,4');
});

test('adjacency applies to manual moves, quick and random layouts and optional diagonals', () => {
  const a = planner();
  a.run("separationPairs = [[0,2]]; students[0].prebound=true; lockedEmptySeats.add(4);");
  assert.equal(a.run('swapSeatAssignments(9,2)'), false);
  assert.equal(a.run('swapSeatAssignments(9,8)'), true);
  a.run('setDiagonalRule(true)');
  assert.equal(a.run('checkSeatExport()'), false);
  for (const action of ['quickArrangeSeats1()', 'quickArrangeSeats2()', 'randomizeSeats()']) {
    a.run(action);
    assert.equal(a.run('seatProblems().length'), 0);
    assert.equal(a.run('students[0].position'), '1,1');
    assert.equal(a.run("students.some(s=>s.position==='1,4')"),false);
    assert.equal(a.run('new Set(students.map(s=>s.position)).size'),3);
  }
});

test('impossible constraints preserve the complete previous layout', () => {
  const a = planner();
  a.run("students.pop(); separationPairs = [[0,1]];");
  a.fields.seatRows.value = '1';
  a.fields.seatCols.value = '2';
  a.run('resizeGrid(); quickArrangeSeats1(); randomizeSeats();');
  assert.equal(a.alerts.length, 2);
  assert.equal(a.run("students.map(s=>s.position).join('|')"), '1,1|1,2');
  a.run('students.forEach(s=>s.prebound=true); randomizeSeats()');
  assert.match(a.alerts.at(-1), /綁定/);
});

test('undo and redo restore rules, roster and positions, and branching discards redo', () => {
  const a = planner();
  a.run("separationPairs=[[1,2]]; markExportDirty('規則'); removeStudentRow(0)");
  assert.equal(a.run('JSON.stringify(separationPairs)'), '[[0,1]]');
  a.run('stepHistory(true)');
  assert.equal(a.run('JSON.stringify(separationPairs)'), '[[1,2]]');
  assert.equal(a.run('students[0].name'), 'Amy');
  a.run('stepHistory(false)');
  assert.equal(a.run('students[0].name'), 'Ben');
  a.run('stepHistory(true); swapSeatAssignments(1,4)');
  assert.equal(a.run('redoStack.length'), 0);
  assert.equal(a.run('students[0].position'), '1,4');
});

test('history is bounded, independent, reloadable and removed on opt-out', () => {
  const a = planner();
  a.run("for(let i=0;i<35;i++) swapSeatAssignments(1,2);");
  assert.equal(a.run('seatHistory.length'),30);
  const b = setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  b.run('startSeatHistory()');
  assert.equal(b.run('seatHistory.length'),30);
  b.fields.historySelect = {value:'0'};
  b.run('renderHistory = () => {}; restoreHistory()');
  assert.equal(b.run('students[0].position'),'1,1');
  b.run('stepHistory(true)');
  assert.equal(b.run('students[0].position'),'1,2');
  b.fields.retainClassData.checked = false;
  b.run('changeClassDataRetention(); saveClassDataNow()');
  assert.equal(b.entries.has('purplecarp.seat-layout.data.v1'),false);
});

test('invalid dimensions are reverted and resizing preserves lock coordinates', () => {
  const a = planner();
  a.run('lockedEmptySeats.add(7)');
  for (const value of ['21','0','-1','2.5','']) {
    a.fields.seatRows.value = value;
    a.run('resizeGrid()');
    assert.equal(Number(a.fields.seatRows.value),6);
  }
  a.fields.seatCols.value = '5';
  a.run('resizeGrid()');
  assert.equal(a.run('lockedEmptySeats.has(6)'),true);
  a.fields.seatCols.value = '2';
  a.run('resizeGrid()');
  assert.equal(Number(a.fields.seatCols.value),5);
});

test('old invalid dimensions no longer prevent roster recovery', () => {
  const a = planner();
  const key = 'purplecarp.seat-layout.data.v1';
  const data = JSON.parse(a.entries.get(key));
  data.settings.seatRows = '21';
  a.entries.set(key,JSON.stringify(data));
  const b = setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.run('students[1].name'),'Ben');
  assert.equal(b.fields.seatRows.value,'20');
});

test('a stale tab cannot silently overwrite newer data', () => {
  const a = planner();
  const b = setup(a.entries);
  b.run('initializeClassStorage(); startSeatHistory()');
  a.run('swapSeatAssignments(1,2)');
  b.run('swapSeatAssignments(1,4)');
  assert.match(b.alerts.at(-1), /其他分頁/);
  assert.equal(JSON.parse(a.entries.get('purplecarp.seat-layout.data.v1')).students[0].position,'1,2');
});

function workbookFixture() {
  const a = planner();
  a.run(`
    students[0].studentId = '00100';
    students[0].prebound = true;
    students[1].studentId = '';
    students[2].studentId = '00300';
    students.splice(1, 0, ensureStudentShape());
    separationPairs = [[0,3],[2,3]];
    includeDiagonals = true;
    lockedEmptySeats.add(7);
    parkedLocks = ['9,8'];
    markExportDirty('設定限制');
  `);
  Object.assign(a.fields.homeroomTeacher, {value:'陳老師'});
  a.fields.seatRows.value = '4';
  a.fields.seatCols.value = '7';
  a.fields.podiumPosition.value = 'top';
  a.fields.pdfOrientation.value = 'portrait';
  a.fields.pdfIncludeDate.checked = false;
  a.run('resizeGrid(); const tabs = seatWorkbookTabs();');
  return a;
}

test('workbook has three tabs, omits empty roster rows and restores settings without leaking history', () => {
  const a = workbookFixture();
  const tabs = JSON.parse(a.run('JSON.stringify(tabs)'));
  assert.deepEqual(tabs.map(t => t.name), ['學生資料','座位設定','相鄰限制']);
  assert.deepEqual(tabs[0].rows[0], ['班級','座號','學號','姓名','幹部','小老師','位置座標','預先綁定','英文姓名']);
  assert.equal(tabs[0].rows.length, 4);
  assert.equal(tabs[0].rows[1][2], '00100');
  assert.equal(tabs[2].rows.length, 3);
  const b = planner();
  b.context.tabs = tabs;
  b.run('importXlsxData(...tabs.map(t => t.rows))');
  assert.equal(b.alerts.length, 0);
  assert.equal(b.fields.homeroomTeacher.value,'陳老師');
  assert.equal(b.fields.podiumPosition.value,'top');
  assert.equal(b.fields.pdfOrientation.value,'portrait');
  assert.equal(b.fields.pdfIncludeDate.checked,false);
  assert.equal(b.run('gridRows === 4 && gridCols === 7 && includeDiagonals'),true);
  assert.equal(b.run("lockedEmptySeats.has(8) && parkedLocks.includes('9,8')"),true);
  assert.equal(b.run('students[0].prebound'),true);
  assert.equal(b.run('JSON.stringify(separationPairs)'),'[[0,2],[1,2]]');
  b.run('stepHistory(true)');
  assert.equal(b.run('gridRows === 6 && !includeDiagonals && lockedEmptySeats.size === 0'),true);
  b.run('stepHistory(false)');
  assert.equal(b.run('separationPairs.length === 2 && lockedEmptySeats.has(8)'),true);
});

test('blank workbook never includes the previous class, rules, locks or teacher', () => {
  const a = workbookFixture();
  const tabs = JSON.parse(a.run('JSON.stringify(seatWorkbookTabs(true))'));
  assert.equal(tabs[0].rows.length,1);
  assert.equal(tabs[2].rows.length,1);
  const cells = tabs.flatMap(tab => tab.rows.flat());
  for (const privateValue of ['陳老師','Amy','00100','9,8','2,1']) assert.ok(!cells.includes(privateValue));
  assert.deepEqual(tabs[1].rows.filter(([name]) => name.includes('鎖定空位')), [['鎖定空位','']]);
  assert.equal(Object.fromEntries(tabs[1].rows)['斜角也算相鄰'],'否');
});

test('worksheet and roster sorting preserve references, including students without an ID', () => {
  const a = workbookFixture();
  a.run(`
    const [header, amy, ben, cal] = tabs[0].rows;
    amy[1] = '99';
    const book = { SheetNames:['相鄰限制','座位設定','學生資料'], Sheets:{
      '相鄰限制':tabs[2].rows, '座位設定':tabs[1].rows, '學生資料':[header,cal,amy,ben]
    }};
    const XLSX = {utils:{sheet_to_json:s=>s}};
    readSeatWorkbook(book);
  `);
  assert.equal(a.alerts.length,0);
  assert.equal(a.run('students[0].name'),'Cal');
  assert.equal(a.run('students[1].seat'),'99');
  assert.equal(a.run('JSON.stringify(separationPairs)'),'[[0,1],[0,2]]');
});

test('a legacy first sheet infers larger grids and does not inherit a different class’s settings', () => {
  const a = workbookFixture();
  a.run(`
    const XLSX = {utils:{sheet_to_json:s=>s}};
    readSeatWorkbook({SheetNames:['座位表'],Sheets:{'座位表':[
      ['班級','座號','學號','姓名','位置座標'], [701,1,9876,'舊生','7,8']
    ]}});
  `);
  assert.equal(a.alerts.length,0);
  assert.equal(a.run('gridRows===7 && gridCols===8 && students[0].position==="7,8"'),true);
  assert.equal(a.fields.homeroomTeacher.value,'');
  assert.equal(a.fields.podiumPosition.value,'bottom');
  assert.equal(a.run('lockedEmptySeats.size + parkedLocks.length + separationPairs.length'),0);
  assert.equal(a.run('includeDiagonals'),false);
});

test('partially present optional tabs use defaults only for missing information', () => {
  const a = workbookFixture();
  a.run("importXlsxData(tabs[0].rows, [], tabs[2].rows)");
  assert.equal(a.run('separationPairs.length === 2 && !includeDiagonals && gridCols === 6'),true);
  a.run("importXlsxData(tabs[0].rows, tabs[1].rows)");
  assert.equal(a.run('separationPairs.length === 0 && includeDiagonals && gridCols === 7'),true);
  assert.equal(a.alerts.length,0);
});

test('bad settings, overlapping locks, ambiguous or missing rule students never partially update the class', () => {
  for (const change of [
    "tabs[1].rows[1][1]=0",
    "tabs[1].rows.push(['鎖定空位','1,1'])",
    "tabs[1].rows.push(['鎖定空位','17,1'])",
    "tabs[1].rows.push(['座位列數',5])",
    "tabs[2].rows[1][0]='unknown'",
    "tabs[0].rows[2][2]='00100'",
    "tabs[2].rows[1][3]='00100'",
    "tabs[2].rows[0].pop()"
  ]) {
    const a = workbookFixture();
    const stored = a.entries.get('purplecarp.seat-layout.data.v1');
    const before = a.run('JSON.stringify(currentSnapshot())');
    a.run(change + '; importXlsxData(...tabs.map(t=>t.rows))');
    assert.equal(a.alerts.length,1,change);
    assert.equal(a.run('JSON.stringify(currentSnapshot())'),before);
    assert.equal(a.entries.get('purplecarp.seat-layout.data.v1'),stored);
  }
});

test('quick role reassignment moves only the selected duty, with one undo step', () => {
  const a = planner();
  a.run(`
    students[0].officers = ['班長','設備股長'];
    students[0].assistant = '數學';
    students[1].officers = ['衛生股長'];
    startSeatHistory();
  `);
  assert.equal(a.run("changeQuickRole('officer','班長',students[0],students[1])"), true);
  assert.equal(a.run('undoStack.length'), 1);
  assert.equal(a.run('getOfficerDisplay(students[0])'), '設備股長');
  assert.equal(a.run('getAssistantDisplay(students[0])'), '數學');
  assert.equal(a.run('getOfficerDisplay(students[1])'), '衛生股長、班長');
  a.run('stepHistory(true)');
  assert.equal(a.run('getOfficerDisplay(students[0])'), '班長、設備股長');
  assert.equal(a.run('getOfficerDisplay(students[1])'), '衛生股長');
  a.run('stepHistory(false)');
  assert.equal(a.run('getOfficerDisplay(students[1])'), '衛生股長、班長');
});

test('shared quick roles survive reload and appear in both Excel and printed rosters', () => {
  const a = planner();
  a.run(`
    changeQuickRole('assistant','閱讀',null,students[0]);
    changeQuickRole('assistant','閱讀',null,students[2]);
    changeQuickRole('assistant','國文',null,students[2]);
  `);
  assert.equal(a.run("changeQuickRole('assistant','閱讀',students[0],students[2])"), false);
  assert.equal(a.run('undoStack.length'), 3);
  const b = setup(a.entries);
  b.run('initializeClassStorage(); startSeatHistory()');
  assert.equal(b.run("getPdfRoleRosterEntries().find(r => r.role==='閱讀').students.join(',')"), '1 Amy,3 Cal');
  assert.equal(b.run('seatWorkbookTabs()[0].rows[3][5]'), '閱讀、國文');
  b.run("changeQuickRole('assistant','閱讀',students[2],null)");
  assert.equal(b.run('students[2].assistant'), '國文');
  assert.equal(b.run('students[0].assistant'), '閱讀');
});

test('sorted quick role choices keep original student indices and reject blank recipients', () => {
  const a = planner();
  a.run("students.reverse(); students.push(ensureStudentShape());");
  assert.equal(a.run("getIndexedStudentsBySeat().map(item => item.index).join(',')"), '2,1,0,3');
  assert.equal(a.run("changeQuickRole('officer','班長',null,students[3])"), false);
  assert.equal(a.run("changeQuickRole('officer','班長',null,students[2])"), true);
  assert.equal(a.run("getPdfRoleRosterEntries()[0].students[0]"), '1 Amy');
});

test('English names are optional in old local snapshots and old history entries', () => {
  const a = planner();
  const key = 'purplecarp.seat-layout.data.v1';
  const snapshot = JSON.parse(a.entries.get(key));
  delete snapshot.settings.showEnglishName;
  for (const student of snapshot.students) delete student.englishName;
  snapshot.history = [{title:'舊紀錄',time:new Date().toISOString(),data:{...snapshot}}];
  a.entries.set(key,JSON.stringify(snapshot));
  const b = setup(a.entries);
  assert.equal(b.run('initializeClassStorage()'),true);
  assert.equal(b.fields.showEnglishName.checked,false);
  assert.equal(b.run('students[0].englishName'), '');
  assert.equal(b.run('seatHistory[0].data.settings.showEnglishName'), false);
  assert.equal(b.alerts.length, 0);
});

test('English names do not overwrite Chinese names and survive workbook export with display off', () => {
  const a = planner();
  a.run(`importXlsxData([['班級','座號','學號','姓名','位置座標','英文姓名'],['701',1,'001','王小明','1,1','Alex Wang']])`);
  assert.equal(a.run('students[0].name'),'王小明');
  assert.equal(a.run('students[0].englishName'),'Alex Wang');
  assert.equal(a.run('visibleEnglishName(students[0])'),'');
  assert.equal(a.run('seatWorkbookTabs()[0].rows[1][8]'),'Alex Wang');
  assert.equal(a.run("Object.fromEntries(seatWorkbookTabs()[1].rows)['顯示英文姓名']"),'否');
  a.fields.showEnglishName.checked = true;
  a.run('markExportDirty(); const tabs=seatWorkbookTabs()');
  assert.equal(a.run('visibleEnglishName(students[0])'),'Alex Wang');
  a.run('stepHistory(true)');
  assert.equal(a.fields.showEnglishName.checked,false);
  a.run('stepHistory(false)');
  assert.equal(a.fields.showEnglishName.checked,true);
  a.run('importXlsxData(...tabs.map(t=>t.rows))');
  assert.equal(a.fields.showEnglishName.checked,true);
  assert.equal(a.run('visibleEnglishName(students[0])'),'Alex Wang');
  assert.equal(a.run("Object.fromEntries(seatWorkbookTabs(true)[1].rows)['顯示英文姓名']"),'否');
  a.run(`importXlsxData([['班級','座號','學號','姓名','位置座標'],[701,1,123,'陳小明','1,1']])`);
  assert.equal(a.fields.showEnglishName.checked,false);
  assert.equal(a.run('students[0].englishName'),'');
});

test('unsaved English field edits persist, and printed Word seats and name lists respect the toggle', () => {
  const a = planner();
  a.listeners.input({target:{value:'Anna & May',closest:()=>true,
    getAttribute:()=>"updateStudentField(0, 'englishName', this.value)"}});
  const b = setup(a.entries);
  b.run('initializeClassStorage()');
  assert.equal(b.run('students[0].englishName'),'Anna & May');
  for (const visible of [false,true]) {
    b.fields.showEnglishName.checked=visible;
    for (const code of ["createEditableWordSeatTable(false,'portrait',9000,7000)",
      "createEditableWordSeatTable(true,'landscape',11000,8500)",
      "createEditableWordNameList('portrait',11000)", "createEditableWordNameStrip(2000,13800)"]) {
      const xml=b.run(code);
      assert.equal(xml.includes('Anna &amp; May'),visible,code);
      assert.ok(xml.includes('Amy'));
    }
  }
});

test('name tags keep Chinese and English in one paragraph without changing the seat layout', () => {
  const a = planner();
  a.run("students[0].name='王小明'; students[0].englishName='  Alex Wang  ';");
  assert.equal(a.run('nameTagText(students[0])'), '王小明');
  a.fields.showEnglishName.checked = true;
  assert.equal(a.run('nameTagText(students[0])'), '王小明 Alex Wang');
  assert.equal(a.run('nameTagText(students[1])'), 'Ben');
  for (const code of ["createEditableWordNameList('portrait',11000)",
      "createEditableWordNameList('landscape',4800)", "createEditableWordNameStrip(2320,13800)"]) {
    assert.match(a.run(code), />王小明 Alex Wang<\/w:t>/);
  }
  const seats = a.run("createEditableWordSeatTable(false,'portrait',9000,7000)");
  assert.ok(seats.includes('王小明</w:t>') && seats.includes('Alex Wang</w:t>'));
});
