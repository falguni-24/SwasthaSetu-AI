import crypto from 'node:crypto';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { HttpError } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { LanguageCode, UserProfile, UserRole } from '../shared/types';

interface LocalCredentialRecord {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  clinicId: string;
  salt: string;
  passwordHash: string;
  resetCode?: string;
  resetExpiresAt?: number;
}

const VALID_ROLES: readonly UserRole[] = [
  'patient',
  'caregiver',
  'clinic',
  'admin',
];
const VALID_LANGUAGES: readonly LanguageCode[] = ['en', 'hi', 'mr'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const credentialStore = new Map<string, LocalCredentialRecord>();
let demoCredentialsSeeded = false;

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const actual = Buffer.from(hashPassword(password, saltHex), 'hex');
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function buildPersonaPayload(record: LocalCredentialRecord) {
  return {
    userId: record.userId,
    email: record.email,
    fullName: record.fullName,
    role: record.role,
    preferredLanguage: record.preferredLanguage,
    clinicId: record.clinicId,
  };
}

function buildUserId(email: string): string {
  const localPart = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const digest = crypto.createHash('sha256').update(email).digest('hex').slice(0, 6);
  return `user-${localPart || 'account'}-${digest}`;
}

function ensureDemoCredentialsSeeded(): void {
  if (demoCredentialsSeeded) return;
  demoCredentialsSeeded = true;
  const demoSeed: Array<{
    userId: string;
    email: string;
    fullName: string;
    role: UserRole;
    preferredLanguage: LanguageCode;
  }> = [
    {
      userId: 'patient-ramesh',
      email: 'ramesh.kulkarni@demo.local',
      fullName: 'Ramesh Kulkarni',
      role: 'patient',
      preferredLanguage: 'mr',
    },
    {
      userId: 'caregiver-priya',
      email: 'priya.kulkarni@demo.local',
      fullName: 'Priya Kulkarni',
      role: 'caregiver',
      preferredLanguage: 'mr',
    },
    {
      userId: 'clinic-dr-anjali',
      email: 'dr.anjali@citycare.demo.local',
      fullName: 'Dr. Anjali Deshmukh',
      role: 'clinic',
      preferredLanguage: 'en',
    },
    {
      userId: 'admin-vikram',
      email: 'admin.vikram@citycare.demo.local',
      fullName: 'Vikram Joshi',
      role: 'admin',
      preferredLanguage: 'en',
    },
  ];
  for (const item of demoSeed) {
    if (credentialStore.has(item.email)) continue;
    const salt = crypto.randomBytes(16).toString('hex');
    credentialStore.set(item.email, {
      ...item,
      clinicId: 'clinic-city-care',
      salt,
      passwordHash: hashPassword('Demo@1234', salt),
    });
  }
}

function parseJsonBody<T>(event: APIGatewayProxyEvent): T {
  if (!event.body) {
    throw new HttpError(400, 'Request body required', 'MISSING_BODY');
  }
  try {
    return JSON.parse(event.body) as T;
  } catch {
    throw new HttpError(400, 'Invalid JSON payload', 'INVALID_JSON');
  }
}

async function ensureProfileInRepo(
  cred: LocalCredentialRecord
): Promise<UserProfile> {
  const repo = getRepository();
  const existing = await repo.getUserProfile(cred.userId);
  if (existing) return existing;

  const created: UserProfile = {
    userId: cred.userId,
    email: cred.email,
    fullName: cred.fullName,
    role: cred.role,
    preferredLanguage: cred.preferredLanguage,
    clinicId: cred.clinicId,
    linkedPatientIds: cred.role === 'caregiver' ? [] : undefined,
    updatedAt: new Date().toISOString(),
  };
  await repo.upsertUserProfile(created);
  return created;
}

export function resetLocalAuthForTesting(): void {
  credentialStore.clear();
  demoCredentialsSeeded = false;
}

/**
 * Local-only email/password authentication handler for development and demo runs
 * when an external identity pool is not configured.
 */
export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    if (process.env.LOCAL_DEMO_MODE !== 'true') {
      throw new HttpError(
        403,
        'Local email/password auth is disabled outside local mode',
        'FORBIDDEN'
      );
    }
    if (event.httpMethod !== 'POST') {
      throw new HttpError(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
    }

    ensureDemoCredentialsSeeded();
    const path = event.path;

    if (path === '/auth/register') {
      const payload = parseJsonBody<{
        email?: string;
        password?: string;
        fullName?: string;
        role?: string;
        preferredLanguage?: string;
      }>(event);

      const email = (payload.email ?? '').trim().toLowerCase();
      const password = payload.password ?? '';
      const fullName = (payload.fullName ?? '').trim();

      if (!EMAIL_REGEX.test(email)) {
        throw new HttpError(400, 'Please enter a valid email address.', 'INVALID_EMAIL');
      }
      if (password.length < 8) {
        throw new HttpError(
          400,
          'Password must be at least 8 characters long.',
          'WEAK_PASSWORD'
        );
      }
      if (fullName.length < 2) {
        throw new HttpError(400, 'Please enter your full name.', 'INVALID_NAME');
      }
      if (credentialStore.has(email)) {
        throw new HttpError(
          409,
          'An account with this email already exists. Please sign in instead.',
          'EMAIL_EXISTS'
        );
      }

      const role: UserRole =
        payload.role && (VALID_ROLES as readonly string[]).includes(payload.role)
          ? (payload.role as UserRole)
          : 'patient';
      const preferredLanguage: LanguageCode =
        payload.preferredLanguage &&
        (VALID_LANGUAGES as readonly string[]).includes(payload.preferredLanguage)
          ? (payload.preferredLanguage as LanguageCode)
          : 'en';

      const salt = crypto.randomBytes(16).toString('hex');
      const record: LocalCredentialRecord = {
        userId: buildUserId(email),
        email,
        fullName: fullName.slice(0, 80),
        role,
        preferredLanguage,
        clinicId: 'clinic-city-care',
        salt,
        passwordHash: hashPassword(password, salt),
      };
      credentialStore.set(email, record);

      const profile = await ensureProfileInRepo(record);
      safeLog('INFO', 'local_auth_registered', { userId: record.userId, role: record.role });
      return jsonResponse(
        201,
        { profile, persona: buildPersonaPayload(record) },
        origin
      );
    }

    if (path === '/auth/login') {
      const payload = parseJsonBody<{ email?: string; password?: string }>(event);
      const email = (payload.email ?? '').trim().toLowerCase();
      const password = payload.password ?? '';

      if (!EMAIL_REGEX.test(email) || password.length === 0) {
        throw new HttpError(
          400,
          'Email address and password are required.',
          'INVALID_INPUT'
        );
      }

      const record = credentialStore.get(email);
      if (!record) {
        throw new HttpError(
          404,
          'No account found for this email. Create an account to get started.',
          'ACCOUNT_NOT_FOUND'
        );
      }

      if (!verifyPassword(password, record.salt, record.passwordHash)) {
        throw new HttpError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
      }

      const profile = await ensureProfileInRepo(record);
      safeLog('INFO', 'local_auth_login', { userId: record.userId, role: record.role });
      return jsonResponse(
        200,
        {
          profile,
          persona: {
            ...buildPersonaPayload(record),
            fullName: profile.fullName,
            preferredLanguage: profile.preferredLanguage,
          },
        },
        origin
      );
    }

    if (path === '/auth/forgot-password') {
      const payload = parseJsonBody<{ email?: string }>(event);
      const email = (payload.email ?? '').trim().toLowerCase();

      if (!EMAIL_REGEX.test(email)) {
        throw new HttpError(400, 'Please enter a valid email address.', 'INVALID_EMAIL');
      }

      const record = credentialStore.get(email);
      if (!record) {
        throw new HttpError(
          404,
          'No account found for this email. Create an account to get started.',
          'ACCOUNT_NOT_FOUND'
        );
      }

      const code = String(crypto.randomInt(100000, 999999));
      record.resetCode = code;
      record.resetExpiresAt = Date.now() + 15 * 60_000;
      safeLog('INFO', 'local_auth_reset_requested', { userId: record.userId });

      return jsonResponse(
        200,
        {
          sent: true,
          email: record.email,
          demoResetCode: code,
          expiresInMinutes: 15,
        },
        origin
      );
    }

    if (path === '/auth/reset-password') {
      const payload = parseJsonBody<{
        email?: string;
        code?: string;
        newPassword?: string;
      }>(event);
      const email = (payload.email ?? '').trim().toLowerCase();
      const code = (payload.code ?? '').trim();
      const newPassword = payload.newPassword ?? '';

      if (!EMAIL_REGEX.test(email) || code.length === 0) {
        throw new HttpError(
          400,
          'Email address and verification code are required.',
          'INVALID_INPUT'
        );
      }
      if (newPassword.length < 8) {
        throw new HttpError(
          400,
          'New password must be at least 8 characters long.',
          'WEAK_PASSWORD'
        );
      }

      const record = credentialStore.get(email);
      if (
        !record ||
        !record.resetCode ||
        record.resetCode !== code ||
        !record.resetExpiresAt ||
        Date.now() > record.resetExpiresAt
      ) {
        throw new HttpError(
          400,
          'Invalid or expired verification code.',
          'INVALID_RESET_CODE'
        );
      }

      const nextSalt = crypto.randomBytes(16).toString('hex');
      record.salt = nextSalt;
      record.passwordHash = hashPassword(newPassword, nextSalt);
      delete record.resetCode;
      delete record.resetExpiresAt;
      safeLog('INFO', 'local_auth_password_reset', { userId: record.userId });

      return jsonResponse(200, { reset: true, email: record.email }, origin);
    }

    throw new HttpError(404, 'Auth route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'localAuth');
  }
}

