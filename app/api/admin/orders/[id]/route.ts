import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { recordRevenueLedger } from '@/lib/revenueLedger';
import { awardPoints } from '@/lib/pointsLedger';

const INCLUDE = {
  user:  { select: { id: true, name: true, phone: true } },
  items: { include: { product: { select: { id: true, name: true, nameEn: true, imageUrl: true, packSize: true } } } },
};

/* ── GET /api/admin/orders/[id] ── */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req, 'pos.manage');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const order = await db.order.findUnique({ where: { id }, include: INCLUDE });
    if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ order });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ── PATCH /api/admin/orders/[id] — update status ── */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req, 'pos.manage');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const { status, reason } = await req.json();

    if (!['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
    }

    const before = await db.order.findUnique({ where: { id }, select: { status: true } });
    if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Restore stock if an order is cancelled after having reserved it.
    if (status === 'CANCELLED' && before.status !== 'CANCELLED') {
      // Sized items reserved stock on the ProductSize row (see checkout), so restore it there.
      const items = await db.orderItem.findMany({ where: { orderId: id }, select: { productId: true, sizeId: true, quantity: true } });
      await Promise.all(
        items.map(i => i.sizeId
          ? db.productSize.update({ where: { id: i.sizeId }, data: { stock: { increment: i.quantity } } })
          : db.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } }))
      );
    }

    const order = await db.order.update({
      where: { id },
      data: {
        status,
        ...(status === 'CANCELLED' && before.status !== 'CANCELLED' && {
          cancelReason: reason || null,
          cancelledAt: new Date(),
        }),
      },
      include: INCLUDE,
    });

    logAudit({
      admin, action: 'UPDATE', entityType: 'Order', entityId: id,
      before: { status: before.status }, after: { status: order.status, cancelReason: order.cancelReason },
    });

    if (status === 'COMPLETED' && before.status !== 'COMPLETED') {
      // An order's items could in principle span products from different clinics (or mix
      // platform + partner products) — no multi-vendor cart UI actually produces that today,
      // so best-effort attribute the whole order to the first clinic-linked product found;
      // an order with only platform products (the common case) stays clinicId=null.
      const productIds = order.items.map(i => i.productId);
      const clinicLink = productIds.length > 0
        ? await db.clinicProduct.findFirst({ where: { productId: { in: productIds } }, select: { clinicId: true } })
        : null;
      recordRevenueLedger({
        sourceType: 'PRODUCT', sourceId: id, patientPaid: order.totalAmount,
        clinicId: clinicLink?.clinicId ?? null, paymentMethod: order.paymentMethod,
      });
      awardPoints({ userId: order.userId, sourceType: 'PRODUCT', sourceId: id, netAmountKs: order.totalAmount });
    }

    if (status === 'CONFIRMED' && before.status !== 'CONFIRMED') {
      notify({
        userId: order.userId,
        type: 'order-confirmed',
        title: 'Order confirmed',
        body: `Your order for ${order.totalAmount.toLocaleString()} MMK has been confirmed.`,
        actionUrl: `/patient/records`,
      });
    }

    return NextResponse.json({ order });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
