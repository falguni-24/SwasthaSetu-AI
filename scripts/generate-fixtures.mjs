import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'scripts', 'synthetic-summaries');

/**
 * Generates a valid single-page PDF 1.4 binary containing the plain-text lines
 * of each synthetic discharge summary so hackathon demos can upload real PDF files.
 */
function buildSimplePdf(lines) {
  const escapedLines = lines.map((line) =>
    line
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ')
  );

  const streamOps = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL'];
  for (const line of escapedLines) {
    streamOps.push(`(${line}) Tj T*`);
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(contentStream, 'utf8')} >> stream\n${contentStream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.txt'));
for (const file of files) {
  const txtPath = path.join(DIR, file);
  const lines = fs.readFileSync(txtPath, 'utf8').split(/\r?\n/);
  const pdfPath = txtPath.replace(/\.txt$/, '.pdf');
  fs.writeFileSync(pdfPath, buildSimplePdf(lines));
  console.log(`Generated ${path.basename(pdfPath)}`);
}

