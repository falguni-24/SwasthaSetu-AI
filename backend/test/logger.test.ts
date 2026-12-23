import { describe, expect, it, vi } from 'vitest';
import { redactForLog, safeLog } from '../src/shared/logger';

describe('PII/PHI-safe logger', () => {
  it('redacts sensitive medical and personal keys', () => {
    const cleaned = redactForLog({
      summaryId: 'sum-123',
      patientName: 'Ramesh Kulkarni',
      ocrText: 'Diagnosis: Acute STEMI. Tab Atorvastatin 40mg HS.',
      phoneNumber: '+919876543210',
      email: 'ramesh@example.com',
      confidenceAvg: 94.2,
    });

    expect(cleaned.summaryId).toBe('sum-123');
    expect(cleaned.confidenceAvg).toBe(94.2);
    expect(cleaned.patientName).toBe('[REDACTED]');
    expect(cleaned.ocrText).toBe('[REDACTED]');
    expect(cleaned.phoneNumber).toBe('[REDACTED]');
    expect(cleaned.email).toBe('[REDACTED]');
  });

  it('scrubs inline email and phone strings from non-blocked fields', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    safeLog('INFO', 'test_event', {
      note: 'Contact priya@example.com or +91 9812345678 immediately',
    });

    const logged = spy.mock.calls[0]?.[0] as string;
    expect(logged).not.toContain('priya@example.com');
    expect(logged).not.toContain('9812345678');
    expect(logged).toContain('[REDACTED_EMAIL]');
    expect(logged).toContain('[REDACTED_PHONE]');
    spy.mockRestore();
  });
});

