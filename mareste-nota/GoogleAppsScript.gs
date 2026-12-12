/**
 * Backend pentru testul „Mărește nota!”.
 * 1. Deschide un proiect Google Apps Script legat de un Google Sheet.
 * 2. Rulează setup() o singură dată.
 * 3. În Project Settings > Script Properties adaugă TEACHER_EMAIL.
 * 4. Publică Deploy > New deployment > Web app; Execute as Me; Who has access: Anyone.
 *
 * Endpoint-ul primește autosalvări și finalizarea testului.
 * Nota este recalculată aici, nu preluată din browser.
 */

const HEADERS = [
  "ID sesiune", "Data începerii", "Ultima actualizare", "Data finalizării",
  "Nume elev", "Clasa", "E-mail elev", "Test",
  "Răspunsuri (JSON)", "Punctaj", "Notă", "Status"
];

const ANSWER_KEY = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0];
const TEST_NAME = "Respect și diversitate – clasa a V-a";

function setup() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty("SPREADSHEET_ID");
  let ss;

  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create("Rezultatele testelor – Educație socială cu Prof. Osman");
    id = ss.getId();
    props.setProperty("SPREADSHEET_ID", id);
  }

  let sheet = ss.getSheetByName("Rezultate");
  if (!sheet) sheet = ss.insertSheet("Rezultate");
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }

  const teacherEmail = props.getProperty("TEACHER_EMAIL");
  Logger.log("Foi de calcul pregătită: " + ss.getUrl());
  Logger.log("TEACHER_EMAIL configurat: " + Boolean(teacherEmail));
}

function doGet() {
  return json_({ ok: true, service: "MaresteNota", message: "Serviciul este activ." });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const data = JSON.parse((e.postData && e.postData.contents) || "{}");
    validate_(data);

    const props = PropertiesService.getScriptProperties();
    const spreadsheetId = props.getProperty("SPREADSHEET_ID");
    if (!spreadsheetId) throw new Error("Rulează mai întâi setup().");

    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName("Rezultate");
    if (!sheet) throw new Error("Foaia «Rezultate» nu există.");

    const now = new Date();
    const values = sheet.getDataRange().getValues();
    let row = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === data.sessionId) {
        row = i + 1;
        break;
      }
    }

    const startedAt = row > 0 ? values[row - 1][1] : now;
    const answersJson = JSON.stringify(data.answers);
    const finalized = data.action === "finalize";
    let score = "";
    let grade = "";
    let completedAt = "";

    if (finalized) {
      if (!Array.isArray(data.answers) || data.answers.length !== ANSWER_KEY.length ||
          data.answers.some(v => v === null || v === undefined || v === "")) {
        throw new Error("Testul nu este complet.");
      }
      score = data.answers.reduce((sum, answer, i) =>
        sum + (Number(answer) === ANSWER_KEY[i] ? 1 : 0), 0);
      grade = Math.round((1 + score * 0.9) * 100) / 100;
      completedAt = now;
    }

    const record = [
      data.sessionId, startedAt, now, completedAt,
      data.studentName, data.className, data.studentEmail,
      data.testName || TEST_NAME, answersJson, score, grade,
      finalized ? "Finalizat" : "În lucru"
    ];

    if (row > 0) {
      sheet.getRange(row, 1, 1, record.length).setValues([record]);
    } else {
      sheet.appendRow(record);
      row = sheet.getLastRow();
    }

    if (finalized && values[row - 1] && values[row - 1][11] !== "Finalizat") {
      sendReports_(data, score, grade, ss.getUrl());
    } else if (finalized && row === sheet.getLastRow()) {
      // La prima trimitere, rândul tocmai adăugat nu avea un status anterior.
      sendReports_(data, score, grade, ss.getUrl());
    }

    return json_({ ok: true, status: finalized ? "finalized" : "saved",
      score: score, grade: grade });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function validate_(d) {
  if (!d || !["save", "finalize"].includes(d.action)) throw new Error("Acțiune invalidă.");
  if (!/^[a-zA-Z0-9-]{12,80}$/.test(String(d.sessionId || ""))) throw new Error("ID sesiune invalid.");
  if (String(d.studentName || "").trim().length < 2) throw new Error("Completează numele elevului.");
  if (!/^[IVXivx0-9 -]{1,12}$/.test(String(d.className || ""))) throw new Error("Clasa nu este validă.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.studentEmail || ""))) throw new Error("Adresa de e-mail nu este validă.");
  if (!Array.isArray(d.answers) || d.answers.length !== ANSWER_KEY.length) throw new Error("Răspunsuri invalide.");
  if (d.answers.some(v => v !== null && v !== "" && ![0, 1, 2].includes(Number(v)))) {
    throw new Error("Un răspuns nu este valid.");
  }
}

function sendReports_(d, score, grade, sheetUrl) {
  const teacher = PropertiesService.getScriptProperties().getProperty("TEACHER_EMAIL");
  if (!teacher) throw new Error("Configurează proprietatea TEACHER_EMAIL înainte de trimiterea rapoartelor.");

  const answersText = d.answers.map((v, i) =>
    (i + 1) + ". " + (v === null || v === "" ? "Fără răspuns" : "Varianta " + (Number(v) + 1))
  ).join("\n");

  const subject = "Rezultat test – " + d.studentName + " – " + score + "/10";
  const body =
    "Test: " + (d.testName || TEST_NAME) + "\n" +
    "Elev: " + d.studentName + "\n" +
    "Clasa: " + d.className + "\n" +
    "E-mail: " + d.studentEmail + "\n" +
    "Punctaj: " + score + "/10\n" +
    "Notă orientativă: " + String(grade).replace(".", ",") + "\n\n" +
    "Răspunsuri selectate:\n" + answersText + "\n\n" +
    "Registrul rezultatelor: " + sheetUrl + "\n\n" +
    "Notă: nota este orientativă și nu înlocuiește evaluarea profesorului.";

  MailApp.sendEmail({ to: d.studentEmail, subject: subject, body: body });
  MailApp.sendEmail({ to: teacher, subject: subject, body: body });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
