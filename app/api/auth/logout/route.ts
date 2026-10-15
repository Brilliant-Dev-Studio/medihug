import { NextResponse } from 'next/server';
import { sessionCookieOptions } from '@/lib/jwt';

/* ── POST /api/auth/logout — ends the patient session cookie. */
export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set('patient_token', '', sessionCookieOptions(0));
  return res;
}
