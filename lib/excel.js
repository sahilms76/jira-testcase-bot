const ExcelJS = require('exceljs');

const FONT = { name: 'Arial', size: 11 };
const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
const HEADER_FONT = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };

const CATEGORY_FILL = {
  Positive: 'FFE2EFDA',
  Negative: 'FFFCE4E4',
  Edge: 'FFFFF2CC',
  Security: 'FFE0E0F8'
};

async function buildWorkbook(issue, aiResult) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Jira Test Case Bot';
  wb.created = new Date();

  // --- Summary sheet ---
  const summary = wb.addWorksheet('Summary');
  summary.columns = [{ width: 22 }, { width: 100 }];

  const summaryRows = [
    ['Ticket', `${issue.key}`],
    ['URL', issue.url],
    ['Title', issue.summary],
    ['Type', issue.issueType],
    ['Priority', issue.priority],
    ['Status', issue.status],
    ['Labels', issue.labels || '-'],
    ['Components', issue.components || '-'],
    ['', ''],
    ['Requirement Summary', aiResult.summary],
    ['Testing Scope & Notes', aiResult.scope_notes],
  ];

  summaryRows.forEach(([label, value]) => {
    const row = summary.addRow([label, value]);
    row.getCell(1).font = { ...FONT, bold: true };
    row.getCell(2).font = FONT;
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  });
  summary.getRow(1).height = 20;

  // --- Test Cases sheet ---
  const sheet = wb.addWorksheet('Test Cases');
  const columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Category', key: 'category', width: 12 },
    { header: 'Priority', key: 'priority', width: 10 },
    { header: 'Title', key: 'title', width: 32 },
    { header: 'Preconditions', key: 'preconditions', width: 28 },
    { header: 'Steps', key: 'steps', width: 45 },
    { header: 'Expected Result', key: 'expected_result', width: 35 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Notes', key: 'notes', width: 25 }
  ];
  sheet.columns = columns;

  const headerRow = sheet.getRow(1);
  headerRow.eachCell(cell => {
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  headerRow.height = 22;

  (aiResult.test_cases || []).forEach(tc => {
    const row = sheet.addRow({
      id: tc.id,
      category: tc.category,
      priority: tc.priority,
      title: tc.title,
      preconditions: tc.preconditions,
      steps: (tc.steps || []).map((s, i) => `${i + 1}. ${s}`).join('\n'),
      expected_result: tc.expected_result,
      status: 'Not Run',
      notes: ''
    });
    row.eachCell(cell => {
      cell.font = FONT;
      cell.alignment = { wrapText: true, vertical: 'top' };
    });
    const fill = CATEGORY_FILL[tc.category];
    if (fill) {
      row.getCell('category').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
    }
  });

  sheet.autoFilter = { from: 'A1', to: `I${sheet.rowCount}` };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  return wb;
}

module.exports = { buildWorkbook };
