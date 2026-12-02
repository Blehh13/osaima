// Builds final/6.CONTENT.docx: table of contents, list of figures and list of
// tables, with page numbers read from the rendered final/7.REPORT.pdf.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Document, Packer, Paragraph, TextRun, AlignmentType, TabStopType, LeaderType, PageBreak } = require("docx");

const FONT = "Times New Roman";
const pdf = path.join(__dirname, "final", "7.REPORT.pdf");
const pages = execFileSync("pdftotext", ["-layout", pdf, "-"]).toString().split("\f");
const find = (re, from = 0) => { for (let i = from; i < pages.length; i++) if (re.test(pages[i])) return i + 1; return null; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const lists = JSON.parse(fs.readFileSync(path.join(__dirname, "final", "lists.json")));
const entries = lists.outline.map((e) => ({ ...e }));
let cursor = 0;
for (const e of entries) {
  const words = e.title.split(" ").slice(0, 2).join(" ");
  const re = e.lvl === 0 ? new RegExp(e.label ? `${esc(e.label)}\\s*\\n\\s*${esc(e.title.split(" ")[0])}` : esc(e.title.split(":")[0])) : new RegExp(`${esc(e.label)}\\s+${esc(words)}`);
  const pg = find(re, cursor);
  e.page = pg || "";
  if (pg) cursor = pg - 1;
}

const W = 9026;
const line = (left, page, o = {}) => new Paragraph({
  tabStops: [{ type: TabStopType.RIGHT, position: W, leader: LeaderType.DOT }],
  spacing: { line: 360, after: 40 }, indent: { left: o.indent || 0 },
  children: [new TextRun({ text: left, font: FONT, size: 24, bold: !!o.bold }), new TextRun({ text: `\t${page}`, font: FONT, size: 24, bold: !!o.bold })],
});
const heading = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: t, font: FONT, size: 32, bold: true })] });
const colHead = (a, b) => new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }], spacing: { after: 120 },
  children: [new TextRun({ text: a, font: FONT, size: 24, bold: true }), new TextRun({ text: `\t${b}`, font: FONT, size: 24, bold: true })] });

const body = [heading("TABLE OF CONTENTS"), colHead("Contents", "Page No.")];
for (const e of entries) {
  if (e.lvl === 0) body.push(line(e.label ? `${e.label}   ${e.title}` : e.title, e.page, { bold: true }));
  else if (e.lvl === 1) body.push(line(`${e.label}  ${e.title}`, e.page, { indent: 480 }));
  else body.push(line(`${e.label}  ${e.title}`, e.page, { indent: 960 }));
}
body.push(line("References", "(separate section)", { bold: true }));
body.push(new Paragraph({ children: [new PageBreak()] }), heading("LIST OF FIGURES"), colHead("Fig. No.   Description of the figure", "Page No."));
for (const [id, cap] of lists.figs) body.push(line(`${id}   ${cap}`, find(new RegExp(`Fig\\. ${esc(id)}\\.`)) || ""));
body.push(new Paragraph({ children: [new PageBreak()] }), heading("LIST OF TABLES"), colHead("Table No.   Description of the table", "Page No."));
for (const [id, cap] of lists.tables) body.push(line(`${id}   ${cap}`, find(new RegExp(`Table ${esc(id)}\\.`)) || ""));

if (lists.listings && lists.listings.length) {
  body.push(new Paragraph({ children: [new PageBreak()] }), heading("LIST OF LISTINGS"), colHead("Listing No.   Description", "Page No."));
  for (const [id, cap] of lists.listings) body.push(line(`${id}   ${cap}`, find(new RegExp(`Listing ${esc(id)}\\.`)) || ""));
}
const doc = new Document({ styles: { default: { document: { run: { font: FONT, size: 24 } } } },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children: body }] });
Packer.toBuffer(doc).then((b) => {
  fs.writeFileSync(path.join(__dirname, "final", "6. CONTENT.docx"), b);
  const missing = entries.filter((e) => !e.page).map((e) => e.label + " " + e.title);
  console.log("wrote 6. CONTENT.docx", entries.length, "entries; missing pages:", missing.length ? missing : "none");
});
