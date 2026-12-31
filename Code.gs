/**
 * DESA PREP 90 — penerima hasil kuis untuk Google Sheets
 * 1) Buat Google Sheet baru.
 * 2) Extensions > Apps Script, tempel kode ini.
 * 3) Deploy > New deployment > Web app.
 *    Execute as: Me | Who has access: Anyone
 * 4) Salin URL /exec ke SHEETS_ENDPOINT di app.js.
 *
 * Sudah memakai versi lama? Tempel kode ini, lalu Deploy > Manage deployments >
 * Edit > Version: New version. URL-nya tetap sama.
 *
 * Privasi: endpoint ini publik dan dapat menerima kiriman siapa pun.
 * Jangan masukkan data sensitif.
 */
const SHEET_NAME = "Hasil Belajar";
const HEADER = ["Waktu diterima","Nama peserta","Hari","Materi","Kategori","Nilai","Benar","Jumlah soal","Jawaban","ID"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const day = Number(data.day), score = Number(data.score);
    if (!(day >= 1 && day <= 90) || !(score >= 0 && score <= 100)) return reply({ok: false, error: "Data tidak valid"});

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) {
      sh = ss.insertSheet(SHEET_NAME);
      sh.appendRow(HEADER);
      sh.setFrozenRows(1);
    } else if (!sh.getRange(1, 10).getValue()) {
      sh.getRange(1, 10).setValue("ID"); // lembar dari versi lama
    }

    // Kiriman ulang dengan ID yang sama tidak dicatat dua kali.
    const id = text(data.id, 60);
    if (id && sh.getLastRow() > 1 &&
        sh.getRange(2, 10, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext()) {
      return reply({ok: true, duplicate: true});
    }
    sh.appendRow([
      new Date(), text(data.participant, 60) || "Peserta", day, text(data.title, 120), text(data.category, 40),
      score, Number(data.correct) || 0, Number(data.total) || 0,
      text(JSON.stringify(data.answers || []), 1000), id
    ]);
    return reply({ok: true});
  } catch (err) {
    return reply({ok: false, error: String(err)});
  } finally {
    lock.releaseLock();
  }
}

/** Batasi panjang dan cegah isi dibaca sebagai rumus. */
function text(v, max) {
  const s = String(v === undefined || v === null ? "" : v).slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput("DESA PREP 90 receiver aktif.").setMimeType(ContentService.MimeType.TEXT);
}
