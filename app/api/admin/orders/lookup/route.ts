import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';

/* ── GET /api/admin/orders/lookup — helpers for the admin "New Order" form.
 *   ?phone=09…  → the patient account with that exact phone, or null
 *   ?q=…        → up to 20 active products matching the name, with their sizes ── */
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req, 'pos.manage');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { searchParams } = req.nextUrl;
    const phone = searchParams.get('phone')?.trim();
    if (phone !== undefined) {
      if (!phone) return NextResponse.json({ user: null });
      const user = await db.user.findUnique({ where: { phone }, select: { id: true, name: true, phone: true, role: true, address: true } });
      return NextResponse.json({ user });
    }

    const q = searchParams.get('q')?.trim() ?? '';
    const products = await db.product.findMany({
      where: {
        isActive: true,
        ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nameEn: { contains: q, mode: 'insensitive' } }] }),
      },
      select: {
        id: true, name: true, nameEn: true, price: true, stock: true, imageUrl: true,
        sizes: { select: { id: true, label: true, priceOverride: true, stock: true } },
      },
      orderBy: { name: 'asc' },
      take: 20,
    });
    return NextResponse.json({ products });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
