import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { notify } from '@/lib/notify';

/* ── GET /api/admin/orders ── */
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req, 'pos.manage');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { searchParams } = req.nextUrl;
    const search   = searchParams.get('search') ?? '';
    const status   = searchParams.get('status') ?? '';
    const page     = parseInt(searchParams.get('page')     ?? '1');
    const pageSize = parseInt(searchParams.get('pageSize') ?? '10');

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { user: { name:  { contains: search, mode: 'insensitive' } } },
        { user: { phone: { contains: search } } },
      ];
    }
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      db.order.findMany({
        where,
        include: {
          user:  { select: { name: true, phone: true } },
          items: { include: { product: { select: { name: true, nameEn: true, imageUrl: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.order.count({ where }),
    ]);

    return NextResponse.json({ orders, total, page, pageSize });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

class OrderInputError extends Error {}

/* ── POST /api/admin/orders — admin creates an order on a patient's behalf (counter / phone
 * sale). The patient is found by phone; if none exists, a PATIENT account is created with the
 * same "unclaimed guest shell" password convention as checkout (bcrypt(phone)), so the person
 * can claim it later through normal registration. Stock is reserved here exactly like checkout.
 * Status is PENDING or CONFIRMED only — completing it goes through PATCH /api/admin/orders/[id],
 * which is where the revenue ledger row and points are recorded. ── */
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req, 'pos.manage');
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const status = body.status === 'PENDING' ? 'PENDING' : 'CONFIRMED';
    const paymentMethod = typeof body.paymentMethod === 'string' && body.paymentMethod ? body.paymentMethod : null;
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;
    const deliveryAddress = typeof body.deliveryAddress === 'string' && body.deliveryAddress.trim() ? body.deliveryAddress.trim() : null;
    const items: { productId: string; sizeId?: string | null; quantity: number }[] = Array.isArray(body.items) ? body.items : [];

    if (!phone || !/^\+?\d{6,15}$/.test(phone)) return NextResponse.json({ error: 'A valid phone number is required.' }, { status: 400 });
    if (items.length === 0) return NextResponse.json({ error: 'Add at least one product.' }, { status: 400 });
    if (items.some(i => typeof i?.productId !== 'string' || !Number.isInteger(i.quantity) || i.quantity < 1)) {
      return NextResponse.json({ error: 'Invalid item or quantity.' }, { status: 400 });
    }

    const { order, createdUser } = await db.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { phone } });
      let createdUser = false;
      if (!user) {
        if (!name) throw new OrderInputError('Name is required for a new customer.');
        user = await tx.user.create({ data: { name, phone, password: await bcrypt.hash(phone, 12), role: 'PATIENT' } });
        createdUser = true;
      }

      const products = await tx.product.findMany({ where: { id: { in: items.map(i => i.productId) } }, include: { sizes: true } });
      const productMap = new Map(products.map(p => [p.id, p]));

      let totalAmount = 0;
      const itemsData = items.map(i => {
        const product = productMap.get(i.productId);
        if (!product) throw new OrderInputError('A product was not found.');
        const size = i.sizeId ? product.sizes.find(s => s.id === i.sizeId) : null;
        if (i.sizeId && !size) throw new OrderInputError(`Size not found for ${product.name}.`);
        if (product.sizes.length > 0 && !size) throw new OrderInputError(`Choose a size for ${product.name}.`);
        const price = size?.priceOverride ?? product.price;
        totalAmount += price * i.quantity;
        return { productId: product.id, sizeId: size?.id ?? null, sizeLabel: size?.label ?? null, quantity: i.quantity, price, name: product.name };
      });

      // Conditional decrement: never lets stock go below zero, even with concurrent sales.
      for (const i of itemsData) {
        const res = i.sizeId
          ? await tx.productSize.updateMany({ where: { id: i.sizeId, stock: { gte: i.quantity } }, data: { stock: { decrement: i.quantity } } })
          : await tx.product.updateMany({ where: { id: i.productId, stock: { gte: i.quantity } }, data: { stock: { decrement: i.quantity } } });
        if (res.count === 0) throw new OrderInputError(`Not enough stock for ${i.name}${i.sizeLabel ? ` (${i.sizeLabel})` : ''}.`);
      }

      const created = await tx.order.create({
        data: {
          userId: user.id, status, totalAmount, paymentMethod, note, deliveryAddress,
          items: { create: itemsData.map(i => ({ productId: i.productId, sizeId: i.sizeId, sizeLabel: i.sizeLabel, quantity: i.quantity, price: i.price })) },
        },
      });
      return { order: created, createdUser };
    }, { maxWait: 15000, timeout: 15000 });

    logAudit({
      admin, action: 'CREATE', entityType: 'Order', entityId: order.id,
      after: { status: order.status, totalAmount: order.totalAmount, paymentMethod: order.paymentMethod, createdUser },
    });

    notify({
      userId: order.userId,
      type: status === 'CONFIRMED' ? 'order-confirmed' : 'order-placed',
      title: status === 'CONFIRMED' ? 'Order confirmed' : 'Order placed',
      body: `Your order for ${order.totalAmount.toLocaleString()} MMK has been ${status === 'CONFIRMED' ? 'confirmed' : 'placed'}.`,
      actionUrl: '/patient/records',
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderInputError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
