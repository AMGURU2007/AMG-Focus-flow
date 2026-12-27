/**
 * AMG Focus Flow — Complete Google Apps Script Backend (`Code.gs`)
 *
 * HOW TO UPDATE YOUR DEPLOYED WEB APP (takes 30 seconds):
 *   1. Open your Google Sheet -> Extensions -> Apps Script.
 *   2. Replace Code.gs with this file and click Save (Ctrl+S).
 *   3. Click Deploy -> Manage deployments -> Edit (pencil icon).
 *   4. Version: choose "New version" -> Execute as: "Me" -> Who has access: "Anyone".
 *   5. Click Deploy! (Your existing /exec URL stays EXACTLY the same.)
 *
 * STRICT PRIVACY:
 *   - `users` tab stores ONLY identity fields (`id`, `username`, `phone_number`, `country_region`, `device`, `account_type`, `created_at`).
 *   - `developers` tab stores ONLY SHA-256 password hashes (NEVER plaintext passwords!), short username, role, puzzle_code, and reveal_key.
 *   - Zero private tasks, notes, reminders, or work logs ever touch this sheet.
 */

const USERS_SHEET = 'users';
const DEVS_SHEET = 'developers';

const USERS_HEADERS = [
  'id',
  'username',
  'phone_number',
  'country_region',
  'device',
  'account_type',
  'created_at',
];

const DEVS_HEADERS = [
  'email',
  'username',
  'password_hash',
  'role',
  'puzzle_code',
  'reveal_key',
  'updated_at',
];

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function sheetToObjects(sheet, headers) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const rows = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return rows
    .filter((r) => String(r[0] || '').trim() !== '')
    .map((r) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = r[i] !== undefined && r[i] !== null ? String(r[i]) : '';
      });
      return obj;
    });
}

function upsertRowByKey(sheet, headers, keyColIdx, keyValue, obj) {
  const cleanKey = String(keyValue || '').trim().toLowerCase();
  if (!cleanKey) return false;
  const values = headers.map((h) => (obj[h] !== undefined && obj[h] !== null ? String(obj[h]) : ''));
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const keys = sheet.getRange(2, keyColIdx + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim().toLowerCase() === cleanKey) {
        // Preserve existing non-empty fields if incoming update omits them
        const existing = sheet.getRange(i + 2, 1, 1, headers.length).getValues()[0];
        const merged = headers.map((_, colIdx) =>
          values[colIdx] !== '' ? values[colIdx] : existing[colIdx]
        );
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([merged]);
        return true;
      }
    }
  }
  sheet.appendRow(values);
  return true;
}

function deleteRowByKey(sheet, keyColIdx, keyValue) {
  const cleanKey = String(keyValue || '').trim().toLowerCase();
  if (!cleanKey) return false;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  const keys = sheet.getRange(2, keyColIdx + 1, lastRow - 1, 1).getValues();
  for (let i = keys.length - 1; i >= 0; i--) {
    if (String(keys[i][0] || '').trim().toLowerCase() === cleanKey) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = String(p.action || '').trim();

    if (action === 'ping') {
      return jsonOut({ ok: true, status: 'alive', ts: Date.now() });
    }

    if (action === 'list_users') {
      const sheet = ensureSheet(USERS_SHEET, USERS_HEADERS);
      return jsonOut({ ok: true, users: sheetToObjects(sheet, USERS_HEADERS) });
    }

    if (action === 'list_devs') {
      const sheet = ensureSheet(DEVS_SHEET, DEVS_HEADERS);
      return jsonOut({ ok: true, developers: sheetToObjects(sheet, DEVS_HEADERS) });
    }

    if (action === 'upsert_user') {
      const sheet = ensureSheet(USERS_SHEET, USERS_HEADERS);
      const id = p.id || p.device_id || '';
      upsertRowByKey(sheet, USERS_HEADERS, 0, id, {
        id: id,
        username: p.username || 'User',
        phone_number: p.phone_number || '',
        country_region: p.country_region || '',
        device: p.device || '',
        account_type: p.account_type || 'PRIMARY',
        created_at: p.created_at || String(Date.now()),
      });
      return jsonOut({ ok: true, id: id });
    }

    return jsonOut({ ok: false, error: 'Unknown GET action' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();

    if (action === 'ping') {
      return jsonOut({ ok: true, status: 'alive', ts: Date.now() });
    }

    if (action === 'upsert_user') {
      const sheet = ensureSheet(USERS_SHEET, USERS_HEADERS);
      const u = body.user || body;
      const id = u.id || u.device_id || '';
      upsertRowByKey(sheet, USERS_HEADERS, 0, id, {
        id: id,
        username: u.username || 'User',
        phone_number: u.phone_number || '',
        country_region: u.country_region || '',
        device: u.device || '',
        account_type: u.account_type || 'PRIMARY',
        created_at: u.created_at || String(Date.now()),
      });
      return jsonOut({ ok: true, id: id });
    }

    if (action === 'delete_user') {
      const sheet = ensureSheet(USERS_SHEET, USERS_HEADERS);
      const target = body.id || body.device_id || body.phone_number || '';
      const deleted = deleteRowByKey(sheet, 0, target);
      return jsonOut({ ok: true, deleted: deleted });
    }

    if (action === 'upsert_dev') {
      const sheet = ensureSheet(DEVS_SHEET, DEVS_HEADERS);
      const d = body.developer || body;
      const email = String(d.email || '').trim().toLowerCase();
      if (!email) {
        return jsonOut({ ok: false, error: 'Missing developer email' });
      }
      upsertRowByKey(sheet, DEVS_HEADERS, 0, email, {
        email: email,
        username: d.username || '',
        password_hash: d.password_hash || '',
        role: d.role || 'OWNER',
        puzzle_code: d.puzzle_code || '',
        reveal_key: d.reveal_key || '',
        updated_at: d.updated_at || String(Date.now()),
      });
      return jsonOut({ ok: true, email: email });
    }

    if (action === 'delete_dev') {
      const sheet = ensureSheet(DEVS_SHEET, DEVS_HEADERS);
      const email = String(body.email || '').trim().toLowerCase();
      const deleted = deleteRowByKey(sheet, 0, email);
      return jsonOut({ ok: true, deleted: deleted });
    }

    return jsonOut({ ok: false, error: 'Unknown POST action' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
