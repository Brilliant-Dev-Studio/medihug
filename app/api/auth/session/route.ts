import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyPatientToken } from '@/lib/jwt';
import { rolesOf } from '@/lib/roleAccess';

/* ── GET /api/auth/session — patient portal identity from the 30-day cookie.
 * localStorage is only a cache; this cookie is what keeps them signed in. */
export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('patient_token')?.value;
    if (!token) return NextResponse.json({ patient: null });

    const payload = await verifyPatientToken(token);
    if (!payload || payload.role !== 'PATIENT' || !payload.phone) {
      return NextResponse.json({ patient: null });
    }

    const user = await db.user.findUnique({
      where: { phone: payload.phone },
      select: { id: true, name: true, phone: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) return NextResponse.json({ patient: null });

    const roles = await rolesOf(user);
    if (!roles.includes('PATIENT')) return NextResponse.json({ patient: null });

    return NextResponse.json({ patient: { id: user.id, name: user.name, phone: user.phone } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
