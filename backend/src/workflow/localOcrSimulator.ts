import type { Block } from '@aws-sdk/client-textract';
import { evaluateTextractBlocks, type OcrExtractionResult } from './ocrTextract';

const CLEAN_SAMPLE_TEXT = [
  'CITY CARE HOSPITAL - DISCHARGE SUMMARY',
  'Diagnosis: Acute Anterior Wall STEMI (Post-PTCA to LAD), Essential Hypertension',
  'Medications on Discharge:',
  '1. Tab Aspirin 75 mg - 1 tablet once daily after breakfast (Morning)',
  '2. Tab Clopidogrel 75 mg - 1 tablet once daily after lunch (Afternoon)',
  '3. Tab Atorvastatin 40 mg - 1 tablet once daily at bedtime (Night)',
  '4. Tab Metoprolol Succinate 25 mg - 1 tablet once daily in the morning',
  'Diet: Low salt, low saturated fat heart-healthy diet. Limit oil and pickles.',
  'Activity: Gentle 15-minute indoor walking after 1 week. Avoid lifting > 3 kg for 4 weeks.',
  'Warning Signs: Chest pain, shortness of breath, dizziness, or black stools - call doctor immediately.',
  'Follow-up: Cardiology OPD on 2026-12-28 at 10:30 AM with Dr. Anjali Deshmukh.',
];

const BLURRY_SAMPLE_BLOCKS: Block[] = [
  { BlockType: 'LINE', Text: 'CITY CARE HOSPITAL - DISCHARGE SUMMARY', Confidence: 94.2 },
  { BlockType: 'LINE', Text: 'Diagnosis: Community Acquired Pneumonia, Type 2 DM', Confidence: 91.5 },
  { BlockType: 'LINE', Text: '1. Tab Amoxicillin-Clavulanate 625 mg - BD x 5 days', Confidence: 93.0 },
  { BlockType: 'LINE', Text: '2. Tab Metf0rmin 500 mg (unclear smudge) - 1-0-1', Confidence: 68.4 },
  { BlockType: 'LINE', Text: '3. Syp Ambroxol 5 ml - TDS if cough (faded ink)', Confidence: 74.1 },
  { BlockType: 'LINE', Text: 'Follow-up: Pulmonology OPD after 5 days', Confidence: 89.7 },
];

function extractTextLinesFromSimplePdf(rawBuffer: Buffer): string[] {
  const raw = rawBuffer.toString('latin1');
  if (!raw.startsWith('%PDF-')) return [];
  const matches = Array.from(raw.matchAll(/\(([^()]*(?:\\.[^()]*)*)\)\s*Tj/g));
  return matches
    .map((m) =>
      m[1]
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\')
        .trim()
    )
    .filter(Boolean);
}

export function simulateLocalTextractOcr(
  fileName: string,
  rawBuffer?: Buffer
): OcrExtractionResult {
  const lower = fileName.toLowerCase();
  if (lower.includes('blur') || lower.includes('low_conf') || lower.includes('handwritten')) {
    return evaluateTextractBlocks(BLURRY_SAMPLE_BLOCKS);
  }

  // Extract lines from plain-text or generated synthetic PDF fixtures
  if (rawBuffer && rawBuffer.length > 0) {
    const isPdf = lower.endsWith('.pdf') || rawBuffer.slice(0, 5).toString('latin1') === '%PDF-';
    const isText =
      lower.endsWith('.txt') ||
      (!isPdf && !lower.endsWith('.png') && !lower.endsWith('.jpg') && !lower.endsWith('.jpeg'));
    const extractedLines = isPdf
      ? extractTextLinesFromSimplePdf(rawBuffer)
      : isText
      ? rawBuffer
          .toString('utf8')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
      : [];

    if (extractedLines.length > 0) {
      const blocks: Block[] = extractedLines.map((line) => ({
        BlockType: 'LINE' as const,
        Text: line,
        Confidence: 95.8,
      }));
      return evaluateTextractBlocks(blocks);
    }
  }

  const cleanBlocks: Block[] = CLEAN_SAMPLE_TEXT.map((line) => ({
    BlockType: 'LINE',
    Text: line,
    Confidence: 96.4,
  }));
  return evaluateTextractBlocks(cleanBlocks);
}

