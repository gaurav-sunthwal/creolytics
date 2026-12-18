// Copies features.csv into the Google Sheet. Paste into the Sheet: Extensions > Apps Script.
// Sent by .github/workflows/feature-sheet.yml. The password is the script property KEY, never written here.
function doPost(e) {
  const reply = (text) => ContentService.createTextOutput(text);
  const body = JSON.parse(e.postData.contents);
  const key = PropertiesService.getScriptProperties().getProperty("KEY");
  if (!key || body.key !== key) return reply("wrong key");

  const rows = Utilities.parseCsv(body.csv);
  if (rows.length < 2 || rows[0][0] !== "Date") return reply("not the feature list"); // Never wipe the tab for a broken file.

  const book = SpreadsheetApp.openById("1MwLZjk1vydAkFr__VZXZ8qqp1MRbhbVzsKyLnBeP344");
  const sheet = book.getSheetByName("Features") || book.insertSheet("Features");
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows).setWrap(true).setVerticalAlignment("top");
  sheet.getRange(1, 1, 1, rows[0].length).setFontWeight("bold");
  sheet.setFrozenRows(1);
  return reply("ok " + (rows.length - 1));
}
