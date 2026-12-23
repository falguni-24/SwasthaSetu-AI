import type { APIGatewayProxyEvent } from 'aws-lambda';
import type { UserRole } from './types';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
  groups: UserRole[];
  clinicId?: string;
}

const VALID_ROLES: readonly UserRole[] = [
  'patient',
  'caregiver',
  'clinic',
  'admin',
];

function parseGroups(rawGroups: unknown): UserRole[] {
  let parts: string[] = [];
  if (Array.isArray(rawGroups)) {
    parts = rawGroups.map(String);
  } else if (typeof rawGroups === 'string' && rawGroups.trim().length > 0) {
    const trimmed = rawGroups.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) parts = parsed.map(String);
      } catch {
        parts = trimmed.split(/[\s,]+/);
      }
    } else {
      parts = trimmed.split(/[\s,]+/);
    }
  }
  return parts.filter((g): g is UserRole =>
    (VALID_ROLES as readonly string[]).includes(g)
  );
}

function resolvePrimaryRole(groups: UserRole[]): UserRole {
  if (groups.includes('admin')) return 'admin';
  if (groups.includes('clinic')) return 'clinic';
  if (groups.includes('caregiver')) return 'caregiver';
  return 'patient';
}

export function extractAuthContext(event: APIGatewayProxyEvent): AuthContext {
  const claims = event.requestContext?.authorizer?.claims as
    | Record<string, unknown>
    | undefined;

  if (claims && typeof claims.sub === 'string' && claims.sub.length > 0) {
    const groups = parseGroups(claims['cognito:groups']);
    const effectiveGroups: UserRole[] = groups.length > 0 ? groups : ['patient'];
    return {
      userId: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : '',
      role: resolvePrimaryRole(effectiveGroups),
      groups: effectiveGroups,
      clinicId:
        typeof claims['custom:clinic_id'] === 'string'
          ? claims['custom:clinic_id']
          : 'clinic-city-care',
    };
  }

  // Local demo header is strictly gated behind LOCAL_DEMO_MODE=true
  if (process.env.LOCAL_DEMO_MODE === 'true') {
    const demoHeader =
      event.headers?.['x-demo-user'] ?? event.headers?.['X-Demo-User'];
    if (demoHeader) {
      try {
        const parsed = JSON.parse(demoHeader) as Partial<AuthContext>;
        if (
          parsed.userId &&
          parsed.role &&
          (VALID_ROLES as readonly string[]).includes(parsed.role)
        ) {
          return {
            userId: parsed.userId,
            email: parsed.email ?? `${parsed.userId}@demo.local`,
            role: parsed.role,
            groups: [parsed.role],
            clinicId: parsed.clinicId ?? 'clinic-city-care',
          };
        }
      } catch {
        throw new HttpError(401, 'Invalid demo auth header', 'INVALID_DEMO_AUTH');
      }
    }
  }

  throw new HttpError(401, 'Authentication required', 'UNAUTHORIZED');
}

export function requireRole(
  ctx: AuthContext,
  allowedRoles: readonly UserRole[]
): void {
  const hasRole = ctx.groups.some((g) => allowedRoles.includes(g));
  if (!hasRole) {
    throw new HttpError(403, 'Insufficient role permissions', 'FORBIDDEN');
  }
}

export function canAccessPatient(
  ctx: AuthContext,
  patientId: string,
  linkedPatientIds: string[] = []
): boolean {
  if (ctx.role === 'clinic' || ctx.role === 'admin') return true;
  if (ctx.role === 'patient') return ctx.userId === patientId;
  if (ctx.role === 'caregiver') return linkedPatientIds.includes(patientId);
  return false;
}

