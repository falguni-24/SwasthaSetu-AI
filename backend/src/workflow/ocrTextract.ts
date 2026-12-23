import {
  DetectDocumentTextCommand,
  GetDocumentTextDetectionCommand,
  StartDocumentTextDetectionCommand,
  TextractClient,
  type Block,
} from '@aws-sdk/client-textract';
import { safeLog } from '../shared/logger';
import type { OcrLowConfidenceFlag } from '../shared/types';

export const OCR_CONFIDENCE_THRESHOLD = 85;

export interface OcrExtractionResult {
  ocrText: string;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: OcrLowConfidenceFlag[];
  needsHumanReview: boolean;
}

export function evaluateTextractBlocks(
  blocks: Block[],
  threshold = OCR_CONFIDENCE_THRESHOLD
): OcrExtractionResult {
  const lineBlocks = blocks.filter(
    (b) => b.BlockType === 'LINE' && typeof b.Text === 'string' && b.Text.trim().length > 0
  );

  if (lineBlocks.length === 0) {
    return {
      ocrText: '',
      ocrConfidenceAvg: 0,
      lowConfidenceFlags: [
        {
          lineNumber: 1,
          text: '[No readable text detected]',
          confidence: 0,
          reason: 'No text lines extracted — human review required',
        },
      ],
      needsHumanReview: true,
    };
  }

  let totalConf = 0;
  const lines: string[] = [];
  const lowConfidenceFlags: OcrLowConfidenceFlag[] = [];

  lineBlocks.forEach((block, index) => {
    const text = (block.Text ?? '').trim();
    const confidence = Number((block.Confidence ?? 0).toFixed(1));
    totalConf += confidence;
    lines.push(text);

    if (confidence < threshold) {
      lowConfidenceFlags.push({
        lineNumber: index + 1,
        text,
        confidence,
        reason: `OCR confidence ${confidence}% is below ${threshold}% safety threshold`,
      });
    }
  });

  const ocrConfidenceAvg = Number((totalConf / lineBlocks.length).toFixed(1));
  const needsHumanReview =
    lowConfidenceFlags.length > 0 || ocrConfidenceAvg < threshold;

  return {
    ocrText: lines.join('\n'),
    ocrConfidenceAvg,
    lowConfidenceFlags,
    needsHumanReview,
  };
}

export async function runTextractOnS3Object(
  bucket: string,
  key: string,
  client = new TextractClient({})
): Promise<OcrExtractionResult> {
  const isPdf = key.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    const res = await client.send(
      new DetectDocumentTextCommand({
        Document: { S3Object: { Bucket: bucket, Name: key } },
      })
    );
    return evaluateTextractBlocks(res.Blocks ?? []);
  }

  const startRes = await client.send(
    new StartDocumentTextDetectionCommand({
      DocumentLocation: { S3Object: { Bucket: bucket, Name: key } },
    })
  );
  const jobId = startRes.JobId;
  if (!jobId) {
    throw new Error('Textract failed to return JobId for PDF');
  }

  const allBlocks: Block[] = [];
  let nextToken: string | undefined;

  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((r) => setTimeout(r, 1500));
    const page = await client.send(
      new GetDocumentTextDetectionCommand({
        JobId: jobId,
        NextToken: nextToken,
      })
    );
    if (page.JobStatus === 'FAILED') {
      throw new Error('Textract async PDF detection failed');
    }
    if (page.JobStatus === 'SUCCEEDED') {
      allBlocks.push(...(page.Blocks ?? []));
      if (page.NextToken) {
        nextToken = page.NextToken;
        continue;
      }
      return evaluateTextractBlocks(allBlocks);
    }
  }

  throw new Error('Textract PDF job timed out');
}

export async function handler(event: {
  summaryId: string;
  patientId: string;
  s3Bucket: string;
  s3Key: string;
}): Promise<OcrExtractionResult & { summaryId: string; patientId: string }> {
  const result = await runTextractOnS3Object(event.s3Bucket, event.s3Key);
  safeLog('INFO', 'ocr_textract_completed', {
    summaryId: event.summaryId,
    ocrConfidenceAvg: result.ocrConfidenceAvg,
    flaggedLines: result.lowConfidenceFlags.length,
    needsHumanReview: result.needsHumanReview,
  });
  return {
    summaryId: event.summaryId,
    patientId: event.patientId,
    ...result,
  };
}

