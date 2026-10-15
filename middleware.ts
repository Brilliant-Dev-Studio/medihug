import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken, verifyDoctorToken, verifyPartnerToken, verifyPatientToken } from '@/lib/jwt';
import { isAdminRole } from '@/lib/permissions';

/** Where a still-valid login cookie should land, so a return visit skips OTP. */
async function portalForPublicEntry(req: NextRequest): Promise<string | null> {
  const patientToken = req.cookies.get('patient_token')?.value;
  if (patientToken) {
    const patient = await verifyPatientToken(patientToken);
    if (patient?.role === 'PATIENT' && patient.phone) return '/patient/dashboard';
  }

  const doctorToken = req.cookies.get('doctor_token')?.value;
  if (doctorToken) {
    const doctor = await verifyDoctorToken(doctorToken);
    if (doctor?.role === 'DOCTOR' && doctor.doctorId) return '/doctor/dashboard';
  }

  const partnerToken = req.cookies.get('partner_token')?.value;
  if (partnerToken) {
    const partner = await verifyPartnerToken(partnerToken);
    if (partner?.role === 'PARTNER' && partner.clinicId) return '/partner/dashboard';
  }

  const adminToken = req.cookies.get('admin_token')?.value;
  if (adminToken) {
    const admin = await verifyAdminToken(adminToken);
    if (admin && isAdminRole(admin.role)) return '/admin/dashboard';
  }

  return null;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === '/' || pathname === '/signin' || pathname === '/register' || pathname === '/verify') {
    const dest = await portalForPublicEntry(req);
    if (dest) return NextResponse.redirect(new URL(dest, req.url));
  }

  if (pathname === '/admin/login') {
    const token = req.cookies.get('admin_token')?.value;
    const payload = token ? await verifyAdminToken(token) : null;
    if (payload && isAdminRole(payload.role)) {
      return NextResponse.redirect(new URL('/admin/dashboard', req.url));
    }
  }

  if (pathname === '/doctor/login') {
    const token = req.cookies.get('doctor_token')?.value;
    const payload = token ? await verifyDoctorToken(token) : null;
    if (payload?.role === 'DOCTOR' && payload.doctorId) {
      return NextResponse.redirect(new URL('/doctor/dashboard', req.url));
    }
  }

  if (pathname === '/partner/login') {
    const token = req.cookies.get('partner_token')?.value;
    const payload = token ? await verifyPartnerToken(token) : null;
    if (payload?.role === 'PARTNER' && payload.clinicId) {
      return NextResponse.redirect(new URL('/partner/dashboard', req.url));
    }
  }

  // Guard /admin routes (except /admin/login)
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const token = req.cookies.get('admin_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/admin/login', req.url));
    }

    const payload = await verifyAdminToken(token);

    if (!payload || !isAdminRole(payload.role)) {
      const res = NextResponse.redirect(new URL('/admin/login', req.url));
      res.cookies.set('admin_token', '', { maxAge: 0, path: '/' });
      return res;
    }

    // Pass user info to page via header (optional, for server components)
    // Headers must be Latin1/ByteString — encode in case of non-ASCII names.
    const reqHeaders = new Headers(req.headers);
    reqHeaders.set('x-admin-id',    payload.id);
    reqHeaders.set('x-admin-name',  encodeURIComponent(payload.name));
    reqHeaders.set('x-admin-phone', payload.phone);

    // No cache so the browser can't show this authenticated page from bfcache
    // after logout when the user hits Back.
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Cache-Control', 'no-store, must-revalidate');
    return res;
  }

  // Guard /doctor routes (except /doctor/login)
  if (pathname.startsWith('/doctor') && pathname !== '/doctor/login') {
    const token = req.cookies.get('doctor_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/doctor/login', req.url));
    }

    const payload = await verifyDoctorToken(token);

    if (!payload || payload.role !== 'DOCTOR' || !payload.doctorId) {
      const res = NextResponse.redirect(new URL('/doctor/login', req.url));
      res.cookies.set('doctor_token', '', { maxAge: 0, path: '/' });
      return res;
    }

    const reqHeaders = new Headers(req.headers);
    reqHeaders.set('x-doctor-id',      payload.doctorId);
    reqHeaders.set('x-doctor-user-id', payload.id);
    reqHeaders.set('x-doctor-name',    encodeURIComponent(payload.name));

    // No cache so the browser can't show this authenticated page from bfcache
    // after logout when the user hits Back.
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Cache-Control', 'no-store, must-revalidate');
    return res;
  }

  // Guard /partner routes (except /partner/login)
  if (pathname.startsWith('/partner') && pathname !== '/partner/login') {
    const token = req.cookies.get('partner_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/partner/login', req.url));
    }

    const payload = await verifyPartnerToken(token);

    if (!payload || payload.role !== 'PARTNER' || !payload.clinicId) {
      const res = NextResponse.redirect(new URL('/partner/login', req.url));
      res.cookies.set('partner_token', '', { maxAge: 0, path: '/' });
      return res;
    }

    const reqHeaders = new Headers(req.headers);
    reqHeaders.set('x-partner-clinic-id', payload.clinicId);
    reqHeaders.set('x-partner-user-id',   payload.id);
    reqHeaders.set('x-partner-name',      encodeURIComponent(payload.name));

    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Cache-Control', 'no-store, must-revalidate');
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/signin', '/register', '/verify', '/admin/:path*', '/doctor/:path*', '/partner/:path*'],
};
