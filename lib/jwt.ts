import { SignJWT, jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'medihug_fallback_secret'
);

export interface AdminTokenPayload {
  id:       string;
  name:     string;
  phone:    string;
  role:     string;
  doctorId?: string;
  clinicId?: string;
}

/** Login session lifetime. JWT `exp` and the cookie `maxAge` must stay the same length. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export async function signAdminToken(payload: AdminTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(SECRET);
}

export async function verifyAdminToken(token: string): Promise<AdminTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as AdminTokenPayload;
  } catch {
    return null;
  }
}

// Doctor and Partner sessions reuse the same JWT shape/secret, just a different cookie name.
export const signDoctorToken   = signAdminToken;
export const verifyDoctorToken = verifyAdminToken;
export const signPartnerToken   = signAdminToken;
export const verifyPartnerToken = verifyAdminToken;
export const signPatientToken   = signAdminToken;
export const verifyPatientToken = verifyAdminToken;

export interface ResetTokenPayload {
  userId: string;
  phone:  string;
  /** Which of the phone's role passwords this reset is allowed to change. */
  role:   string;
  purpose: 'password_reset';
}

// Short-lived token proving OTP was verified — presented to /reset to actually change the password.
export async function signResetToken(payload: ResetTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(SECRET);
}

export async function verifyResetToken(token: string): Promise<ResetTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    if (payload.purpose !== 'password_reset') return null;
    return payload as unknown as ResetTokenPayload;
  } catch {
    return null;
  }
}
