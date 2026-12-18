const DEFAULT_FOLDER_ID = '1nk53Grw-YlHVF_SGiN6MMkfAZR5hEFBt';
const CLASS_FOLDERS = {
  JHS2: '1nk53Grw-YlHVF_SGiN6MMkfAZR5hEFBt',
  HS1: '1yhpKewzWUMzzOp7A06vh1JT2TljRr6oq',
  HS2: '1yhpKewzWUMzzOp7A06vh1JT2TljRr6oq'
};

function doGet(e) {
    const tpl = HtmlService.createTemplateFromFile('Index');
      tpl.className = (e && e.parameter && e.parameter.class) ? e.parameter.class : 'JHS2';
        return tpl.evaluate()
            .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
                .setTitle('Winter Study Leaderboard');
                
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    toggleWorksheet(body.className, body.row, body.colIndex, body.isChecked);
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ error: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getTrackerData(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName || 'JHS2');
  if (!sheet) throw new Error('Sheet tab not found: ' + (sheetName || 'JHS2'));

  syncDrivePdfsToSheet(sheet);

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return { worksheets: [], students: [] };

  const worksheets = data[0].slice(1).map(w => String(w).trim()).filter(Boolean);
  const students = [];

  for (let r = 1; r < data.length; r++) {
    const name = String(data[r][0]).trim();
    if (!name) continue;
    const checks = worksheets.map((_, i) => data[r][i + 1] === true);
    const completed = checks.filter(Boolean).length;
    students.push({ row: r + 1, name, checks, completed });
  }

  return { worksheets, students };
}

function toggleWorksheet(sheetName, row, colIndex, isChecked) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName || 'JHS2');
  sheet.getRange(row, colIndex + 2).setValue(isChecked);
  return true;
}

function syncDrivePdfsToSheet(sheet) {
  const folderId = CLASS_FOLDERS[sheet.getName()] || DEFAULT_FOLDER_ID;
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existing = lastCol > 1 ? sheet.getRange(1, 2, 1, lastCol - 1).getValues()[0].map(String) : [];
  const existingSet = new Set(existing.map(s => s.trim()));
  const newFiles = [];

  while (files.hasNext()) {
    const fileName = files.next().getName();
    if (!/\.(pdf|docx)$/i.test(fileName)) continue;
    const name = fileName.replace(/\.(pdf|docx)$/i, '').trim();
    if (name && !existingSet.has(name)) newFiles.push(name);
  }
  newFiles.sort();
  if (newFiles.length === 0) return;

  const startCol = lastCol + 1;
  const lastRow = sheet.getLastRow();
  sheet.getRange(1, startCol, 1, newFiles.length).setValues([newFiles]);
  if (lastRow > 1) {
    sheet.getRange(2, startCol, lastRow - 1, newFiles.length).insertCheckboxes();
  }
}