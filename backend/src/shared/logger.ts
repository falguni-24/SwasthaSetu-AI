/**
 * PII/PHI-safe structured logger for DischargeSathi.
 * Never logs raw OCR text, clinical conditions, medications, names, emails, or phone numbers.
 */

const BLOCKED_KEYS = new Set([
  'ocrtext',
  'rawtext',
  'text',
  'patientname',
  'fullname',
  'name',
  'email',
  'caregiveremail',
  'phone',
  'phonenumber',
  'caregiverphone',
  'diagnosis',
  'diagnosissummary',
  'medications',
  'question',
  'answer',
  'authorization',
  'token',
  'password',
  'body',
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_PATTERN = /\+?\d[\d\s\-()]{7,}\d/g;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return value
      .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
      .replace(PHONE_PATTERN, '[REDACTED_PHONE]')
      .slice(0, 160);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (BLOCKED_KEYS.has(key.toLowerCase())) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = sanitizeValue(val, depth + 1);
      }
    }
    return clean;
  }

  return String(value);
}

export function redactForLog(meta: Record<string, unknown>): Record<string, unknown> {
  return sanitizeValue(meta) as Record<string, unknown>;
}

export function safeLog(
  level: 'INFO' | 'WARN' | 'ERROR',
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    meta: redactForLog(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

