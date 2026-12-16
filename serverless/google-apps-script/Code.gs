/**
 * Matara Divisional Secretariat - Social Services Division
 * Google Apps Script Serverless Backend for Google Sheets
 *
 * Deploy as Web App:
 * 1. Open your existing Google Sheet -> Extensions -> Apps Script
 * 2. Paste this file into Code.gs
 * 3. Project Settings -> Script Properties -> Add API_SECRET = <strong random secret>
 * 4. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
 */
const SHEET_TAB = 'SocialServices';
const WELFARE_TAB = 'WelfareActivities';

function getSecretToken_() {
  return PropertiesService.getScriptProperties().getProperty('API_SECRET') || '';
}

function authorize_(token) {
  const expected = getSecretToken_();
  return Boolean(expected) && token === expected;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const token = (e && e.parameter && e.parameter.token) || '';
  if (!authorize_(token)) {
    return jsonOut_({ ok: false, error: 'Unauthorized' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_TAB) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  const rows = values.length > 1 ? values.slice(1) : [];
  return jsonOut_({ ok: true, sheetName: sheet.getName(), rows: rows });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!authorize_(body.token)) {
      return jsonOut_({ ok: false, error: 'Unauthorized' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_TAB) || ss.getSheets()[0];

    if (body.action === 'syncBeneficiaries' && Array.isArray(body.rows)) {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow([
          'අනු අංකය',
          'ලේඛන අංකය',
          'නම',
          'භාරකරුගේ නම',
          'ලිපිනය',
          'ආබාධිත භාවය',
          'දුරකථන අංකය',
          'ජා.හැ.අංකය',
          'උපන් දිනය',
          'ස්ත්‍රී පුරුෂ භාවය',
          'QR අංකය',
          'පුණරුත්තාපන සැලසුම්',
        ]);
      }
      if (body.rows.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, body.rows.length, 12).setValues(body.rows);
      }
      return jsonOut_({ ok: true, count: body.rows.length });
    }

    if (body.action === 'logWelfare' && Array.isArray(body.row)) {
      let wSheet = ss.getSheetByName(WELFARE_TAB);
      if (!wSheet) {
        wSheet = ss.insertSheet(WELFARE_TAB);
        wSheet.appendRow([
          'Date',
          'Beneficiary Name',
          'NIC',
          'Category',
          'Service Title',
          'Amount / Qty',
          'Status',
          'Handled By',
          'Remarks',
        ]);
      }
      wSheet.appendRow(body.row);
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
