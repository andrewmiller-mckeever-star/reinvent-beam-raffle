/**
 * Receives raffle entries from the public page and writes them to this Sheet.
 *
 * One-time setup:
 *   1. Run setup() from the editor and approve the permissions prompt.
 *   2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *   3. Copy the /exec URL into config.js on the website.
 */
const SHEET_ID = '1L3SaGp-d-5tocGvPqQaVY63FcltqjGVBu17-Ub5EXsE';
const ENTRIES = 'Entries';
const DASHBOARD = 'Dashboard';
const WINNERS = 'Winners';
const PRIZES = [
  'Grand prize: $2,500',
  'Runner-up: $500',
  'Runner-up: $500',
  'Runner-up: $500',
  'Runner-up: $500',
  'Runner-up: $500',
];

const FIELDS = [
  ['timestamp', 'Timestamp'],
  ['name', 'Name'],
  ['email', 'Email'],
  ['company', 'Company'],
  ['role', 'Role'],
  ['role_other', 'Role (other)'],
  ['models', 'Models used'],
  ['models_other', 'Models (other)'],
  ['providers', 'Inference providers'],
  ['providers_other', 'Providers (other)'],
  ['harnesses', 'Harness / agent tools'],
  ['harnesses_other', 'Harness (other)'],
  ['workflows', 'Top token-spend workflows'],
  ['workflows_other', 'Workflows (other)'],
  ['monthly_spend', 'Monthly inference spend'],
  ['monthly_tokens', 'Monthly token volume'],
  ['priorities', 'Top priorities'],
  ['cloud', 'Cloud'],
  ['cloud_other', 'Cloud (other)'],
  ['web_data', 'Uses live web data'],
  ['web_capabilities', 'Web data needed'],
  ['web_capabilities_other', 'Web data (other)'],
  ['evaluating', 'Evaluating new providers or models'],
  ['follow_up', 'Wants follow-up call'],
  ['pain_point', 'Biggest pain point'],
  ['rules_agreed', 'Agreed to rules'],
  ['contact_ok', 'OK to contact'],
  ['source', 'Source'],
  ['user_agent', 'User agent'],
  ['duplicate', 'Duplicate email'],
  ['excluded', 'Exclude from drawing'],
];
const COL = Object.fromEntries(FIELDS.map(([key], i) => [key, i + 1]));

// Option values must match OPTIONS in the website's app.js, or the dashboard counts miss them.
const BREAKDOWNS = [
  ['monthly_spend', 'Monthly inference spend', true, ['Under $1K', '$1K–10K', '$10K–50K', '$50K–250K', '$250K–1M', '$1M+', "I don't know"]],
  ['monthly_tokens', 'Monthly token volume', true, ['Under 100M', '100M–1B', '1B–10B', '10B–100B', '100B+', "I don't know"]],
  ['evaluating', 'Evaluating new providers or models', true, ['Now', 'Within 3 months', 'In 6+ months', 'Not looking']],
  ['role', 'Role', true, ['Software engineer', 'AI/ML engineer', 'Engineering leader', 'Founder / executive', 'Product', 'Data / analytics', 'Other']],
  ['models', 'Models used', false, ['Claude (Anthropic)', 'GPT (OpenAI)', 'Gemini (Google)', 'Grok (xAI)', 'Llama / Muse (Meta)', 'Qwen', 'DeepSeek', 'Kimi', 'GLM', 'MiniMax', 'Mistral', 'gpt-oss', 'Beam', 'Other']],
  ['providers', 'Inference providers', false, ['OpenAI API', 'Anthropic API', 'Google Vertex / Gemini API', 'AWS Bedrock', 'Azure', 'OpenRouter or another router', 'Together, Fireworks, Baseten, or similar', 'Self-hosted (vLLM, SGLang)', 'Other']],
  ['harnesses', 'Harness / agent tools', false, ['Claude Code', 'Codex', 'Cursor', 'GitHub Copilot', 'Factory Droid', 'Windsurf', 'Cline / Roo / OpenCode', 'Agent framework (LangGraph, CrewAI, Agents SDK)', 'Custom in-house', 'None yet', 'Other']],
  ['workflows', 'Top token-spend workflows', false, ['Coding agents', 'RAG / internal search', 'Web research agents', 'Customer support / chat', 'Document and data extraction', 'Background automation agents', 'Evals, synthetic data, or RL', 'Content generation', 'Other']],
  ['priorities', 'Top priorities', false, ['Lower cost', 'Lower latency', 'Higher rate limits', 'Model quality', 'Zero data retention', 'US hosting / compliance', 'Uptime and failover', 'Open-weight models']],
  ['cloud', 'Cloud', true, ['AWS', 'Google Cloud', 'Azure', 'Multi-cloud', 'On-prem', 'Other']],
  ['web_data', 'Uses live web data', true, ['Yes, today', 'Not yet, but we need it', 'No', 'Not sure']],
  ['web_capabilities', 'Web data needed', false, ['Web search', 'Page fetching and extraction', 'News', 'People search', 'Company data', 'Knowledge and entity facts', 'Deep research', 'Financial data', 'Other']],
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Raffle')
    .addItem('Draw winners (1 grand + 5 runner-up)', 'drawWinners')
    .addItem('Draw one alternate', 'drawAlternate')
    .addSeparator()
    .addItem('Rebuild dashboard', 'buildDashboard')
    .addToUi();
}

function setup() {
  const ss = ss_();
  let sheet = ss.getSheetByName(ENTRIES);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName(ENTRIES);
  }
  sheet.getRange(1, 1, 1, FIELDS.length).setValues([FIELDS.map(([, label]) => label)]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(3);
  getOrCreate_(WINNERS);
  buildDashboard();
}

function doGet() {
  const sheet = ss_().getSheetByName(ENTRIES);
  return json_({ ok: true, entries: sheet ? Math.max(sheet.getLastRow() - 1, 0) : 0 });
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  // Honeypot: real people never see or fill the "website" field.
  if (p.website) return json_({ ok: true });
  if (!p.name || !p.email || p.rules_agreed !== 'Yes') {
    return json_({ ok: false, error: 'missing_required' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = ss_().getSheetByName(ENTRIES);
    const email = String(p.email).trim().toLowerCase();
    const lastRow = sheet.getLastRow();
    let duplicate = false;
    if (lastRow > 1) {
      duplicate = sheet
        .getRange(2, COL.email, lastRow - 1, 1)
        .getValues()
        .some(([v]) => String(v).trim().toLowerCase() === email);
    }
    const row = FIELDS.map(([key]) => {
      if (key === 'timestamp') return new Date();
      if (key === 'email') return clean_(email);
      if (key === 'duplicate') return duplicate ? 'YES' : '';
      if (key === 'excluded') return p.source === 'test' ? 'TEST ENTRY' : '';
      return clean_(p[key]);
    });
    sheet.appendRow(row);
    return json_({ ok: true, duplicate });
  } finally {
    lock.releaseLock();
  }
}

function buildDashboard() {
  const sheet = getOrCreate_(DASHBOARD);
  sheet.clear();
  const ref = (key) => `${ENTRIES}!${colLetter_(COL[key])}2:${colLetter_(COL[key])}`;
  const rows = [
    ['Summary', ''],
    ['Total entries', `=COUNTA(${ref('email')})`],
    ['Unique emails', `=IFERROR(COUNTUNIQUE(${ref('email')}),0)`],
    ['Want a follow-up call', `=COUNTIF(${ref('follow_up')},"Yes")`],
    ['OK to contact', `=COUNTIF(${ref('contact_ok')},"Yes")`],
    ['Evaluating now', `=COUNTIF(${ref('evaluating')},"Now")`],
    ['', ''],
  ];
  const headerRows = [1];
  BREAKDOWNS.forEach(([key, label, exact, options]) => {
    headerRows.push(rows.length + 1);
    rows.push([label, 'Count']);
    options.forEach((opt) => {
      const criterion = exact ? opt : `*${opt}*`;
      rows.push([opt, `=COUNTIF(${ref(key)},"${criterion.replace(/"/g, '""')}")`]);
    });
    rows.push(['', '']);
  });
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  headerRows.forEach((r) => sheet.getRange(r, 1, 1, 2).setFontWeight('bold').setBackground('#D5C0FF'));
  sheet.setColumnWidth(1, 320);
  sheet.setColumnWidth(2, 90);
}

function drawWinners() {
  const winners = getOrCreate_(WINNERS);
  if (winners.getLastRow() > 1 && !confirm_('Winners were already drawn. Draw a new full set below the existing rows?')) return;
  const pool = eligiblePool_(winnerEmails_());
  if (pool.length === 0) return alert_('No eligible entries yet.');
  shuffle_(pool);
  const drawId = Utilities.getUuid().slice(0, 8);
  const drawnAt = new Date();
  const picks = pool.slice(0, PRIZES.length).map((r, i) => [
    drawnAt, drawId, PRIZES[i], r[COL.name - 1], r[COL.email - 1], r[COL.company - 1], pool.length, '',
  ]);
  writeWinners_(winners, picks);
  alert_(`Drew ${picks.length} winner(s) from ${pool.length} eligible entries. See the Winners tab.`);
}

function drawAlternate() {
  const winners = getOrCreate_(WINNERS);
  const pool = eligiblePool_(winnerEmails_());
  if (pool.length === 0) return alert_('No eligible entries left for an alternate.');
  shuffle_(pool);
  const r = pool[0];
  writeWinners_(winners, [[new Date(), Utilities.getUuid().slice(0, 8), 'Alternate', r[COL.name - 1], r[COL.email - 1], r[COL.company - 1], pool.length, '']]);
  alert_(`Alternate drawn: ${r[COL.name - 1]} (${r[COL.email - 1]}).`);
}

// One entry per email (the first one), must have agreed to the rules, and not manually excluded.
function eligiblePool_(skipEmails) {
  const sheet = ss_().getSheetByName(ENTRIES);
  const values = sheet.getDataRange().getValues().slice(1);
  const seen = new Set(skipEmails);
  const pool = [];
  values.forEach((r) => {
    const email = String(r[COL.email - 1]).trim().toLowerCase();
    if (!email || seen.has(email)) return;
    seen.add(email);
    if (r[COL.rules_agreed - 1] !== 'Yes') return;
    if (String(r[COL.excluded - 1]).trim()) return;
    pool.push(r);
  });
  return pool;
}

function winnerEmails_() {
  const sheet = ss_().getSheetByName(WINNERS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 5, sheet.getLastRow() - 1, 1).getValues().map(([v]) => String(v).trim().toLowerCase());
}

function writeWinners_(sheet, rows) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Drawn at', 'Draw ID', 'Prize', 'Name', 'Email', 'Company', 'Eligible pool size', 'Status (notified / accepted / forfeited)']);
    sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function shuffle_(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// Opened by ID so the script works whether or not it is bound to the Sheet.
function ss_() {
  return SpreadsheetApp.openById(SHEET_ID);
}

function getOrCreate_(name) {
  const ss = ss_();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

// Prefix values that Sheets would otherwise run as formulas.
function clean_(v) {
  let s = String(v == null ? '' : v).trim().slice(0, 2000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function colLetter_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function alert_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

function confirm_(msg) {
  try {
    const ui = SpreadsheetApp.getUi();
    return ui.alert(msg, ui.ButtonSet.YES_NO) === ui.Button.YES;
  } catch (e) {
    Logger.log(msg + ' (no UI, proceeding)');
    return true;
  }
}
