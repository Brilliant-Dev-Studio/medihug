import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { sendSms } from '@/lib/sms';

const MAX_LEN = 500;

/* ── POST /api/admin/patient-message — admin sends a free-text message to the patient behind
 * an appointment or custom time request. Always delivered as an in-app notification; also as
 * SMS when `sms` is true. The recipient is resolved from the record server-side, never taken
 * from the client, so an admin can only message the patient the record belongs to. ── */
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req, 'dashboard.view');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { kind, id, message, sms } = await req.json();
    const text = typeof message === 'string' ? message.trim() : '';

    if ((kind !== 'appointment' && kind !== 'customTimeRequest') || typeof id !== 'string' || !id) {
      return NextResponse.json({ error: 'kind and id are required.' }, { status: 400 });
    }
    if (!text) return NextResponse.json({ error: 'Message is empty.' }, { status: 400 });
    if (text.length > MAX_LEN) return NextResponse.json({ error: `Message is longer than ${MAX_LEN} characters.` }, { status: 400 });

    const record = kind === 'appointment'
      ? await db.appointment.findUnique({ where: { id }, select: { user: { select: { id: true, phone: true } } } })
      : await db.customTimeRequest.findUnique({ where: { id }, select: { user: { select: { id: true, phone: true } } } });
    const user = record?.user;
    if (!user) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

    await notify({
      userId: user.id,
      type: 'admin-message',
      title: 'MediHug',
      body: text,
      actionUrl: kind === 'appointment' ? `/patient/appointments/${id}` : '/patient/appointments',
      actorName: 'MediHug',
    });

    let smsResult: 'sent' | 'failed' | 'skipped' = 'skipped';
    if (sms === true) {
      if (!user.phone) smsResult = 'failed';
      else smsResult = (await sendSms(user.phone, `MediHug: ${text}`)).ok ? 'sent' : 'failed';
    }

    logAudit({
      admin, action: 'CREATE', entityType: 'PatientMessage', entityId: id,
      after: { kind, userId: user.id, message: text, sms: smsResult },
    });

    return NextResponse.json({ ok: true, sms: smsResult });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
