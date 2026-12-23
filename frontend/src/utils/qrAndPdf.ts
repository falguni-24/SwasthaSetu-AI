import type { DischargeSummaryRecord, LanguageCode } from '../types';

/**
 * Generates a deterministic 25x25 visual QR matrix containing standard 7x7
 * finder patterns + encoded verification digest for digital discharge cards.
 */
export function buildQrMatrix(payload: string): boolean[][] {
  const size = 25;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCore;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing strips
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic hash-seeded data bits
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  const inReserved = (r: number, c: number) =>
    (r < 8 && c < 8) ||
    (r < 8 && c >= size - 8) ||
    (r >= size - 8 && c < 8) ||
    r === 6 ||
    c === 6;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (inReserved(r, c)) continue;
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      grid[r][c] = (seed & 1) === 1;
    }
  }

  return grid;
}

/**
 * Generates and downloads a valid single-page PDF 1.4 summary document.
 */
export function downloadSummaryPdf(
  summary: DischargeSummaryRecord,
  language: LanguageCode,
  patientName: string
): void {
  const plan = summary.plans?.en; // PDF uses ASCII Helvetica encoding cleanly
  const lines: string[] = [
    'SWASTHASETU AI - DIGITAL DISCHARGE SUMMARY CARD',
    `Patient: ${patientName} | Language Selected: ${language.toUpperCase()}`,
    `Document: ${summary.fileName} | Summary ID: ${summary.summaryId}`,
    `Status: ${summary.status} | Doctor Verified: ${summary.doctorVerified ? 'YES' : 'PENDING'}`,
    '--------------------------------------------------------------------',
    `Diagnosis: ${plan?.diagnosisSummary ?? 'See attached discharge summary'}`,
    '',
    'Medications Schedule:',
    ...(plan?.medications.map(
      (m, i) => `${i + 1}. [${m.slot.toUpperCase()}] ${m.name} ${m.dosage} - ${m.frequency}`
    ) ?? ['No parsed medications']),
    '',
    'Diet & Activity:',
    ...(plan?.dietInstructions.map((d) => `- Diet: ${d}`) ?? []),
    ...(plan?.activityInstructions.map((a) => `- Activity: ${a}`) ?? []),
    '',
    'Warning Signs (Call Doctor Immediately):',
    ...(plan?.warningSigns.map((w) => `! ${w}`) ?? []),
    '',
    `Follow-Up: ${plan?.followUpDate ?? 'As advised'} ${plan?.followUpInstructions ?? ''}`,
    '--------------------------------------------------------------------',
    "SAFETY NOTICE: Not medical advice; follow your doctor's instructions.",
  ];

  const escaped = lines.map((line) =>
    line
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ')
      .slice(0, 92)
  );

  const ops = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL'];
  for (const line of escaped) {
    ops.push(`(${line}) Tj T*`);
  }
  ops.push('ET');
  const stream = ops.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SwasthaSetuAI-${summary.summaryId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

