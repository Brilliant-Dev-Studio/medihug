'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, Search, Plus, Minus, Trash2, UserCheck, UserPlus, Package } from 'lucide-react';

const PRIMARY = '#2ab5ad';

interface Size { id: string; label: string; priceOverride: number | null; stock: number }
interface Product { id: string; name: string; nameEn: string | null; price: number; stock: number; imageUrl: string | null; sizes: Size[] }
interface CartLine { key: string; product: Product; size: Size | null; quantity: number }
interface FoundUser { id: string; name: string; phone: string; role: string; address: string | null }
interface PaymentMethodOption { key: string; label: string }

const unitPrice = (l: { product: Product; size: Size | null }) => l.size?.priceOverride ?? l.product.price;
const lineStock = (l: { product: Product; size: Size | null }) => l.size ? l.size.stock : l.product.stock;

export default function NewOrderPage() {
  const router = useRouter();

  // Customer
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [found, setFound] = useState<FoundUser | null>(null);
  const [lookedUp, setLookedUp] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  // Products
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);

  // Order
  const [methods, setMethods] = useState<PaymentMethodOption[]>([]);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [status, setStatus] = useState<'CONFIRMED' | 'PENDING'>('CONFIRMED');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/finance/payment-methods').then(r => r.json()).then(d => setMethods(d.methods ?? [])).catch(() => {});
  }, []);

  // Debounced product search
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/admin/orders/lookup?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        const data = await res.json();
        setResults(data.products ?? []);
      } catch { /* aborted */ } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [query]);

  async function lookupPhone() {
    const p = phone.trim();
    if (!p) return;
    setLookingUp(true);
    try {
      const res = await fetch(`/api/admin/orders/lookup?phone=${encodeURIComponent(p)}`);
      const data = await res.json();
      setFound(data.user ?? null);
      if (data.user) {
        setName(data.user.name);
        if (data.user.address && !address) setAddress(data.user.address);
      }
      setLookedUp(true);
    } finally {
      setLookingUp(false);
    }
  }

  function addToCart(product: Product, size: Size | null) {
    const key = `${product.id}:${size?.id ?? ''}`;
    setCart(c => {
      const existing = c.find(l => l.key === key);
      if (existing) return c.map(l => l.key === key ? { ...l, quantity: Math.min(l.quantity + 1, lineStock(l)) } : l);
      return [...c, { key, product, size, quantity: 1 }];
    });
  }

  function setQty(key: string, qty: number) {
    setCart(c => c.map(l => l.key === key ? { ...l, quantity: Math.max(1, Math.min(qty, lineStock(l))) } : l));
  }

  const total = cart.reduce((s, l) => s + unitPrice(l) * l.quantity, 0);
  const canSubmit = phone.trim() && lookedUp && (found || name.trim()) && cart.length > 0 && !saving;

  async function submit() {
    if (!canSubmit) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(), name: name.trim(), status, paymentMethod: paymentMethod || null,
          note, deliveryAddress: address,
          items: cart.map(l => ({ productId: l.product.id, sizeId: l.size?.id ?? null, quantity: l.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? 'Could not create the order.'); return; }
      router.push(`/admin/orders/${data.order.id}`);
    } catch {
      setError('Could not create the order.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      <Link href="/admin/orders" className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 w-fit">
        <ArrowLeft className="w-4 h-4" /> Back to orders
      </Link>
      <div>
        <h1 className="text-xl font-bold text-gray-800">New Order</h1>
        <p className="text-sm text-gray-400 mt-0.5">Create an order for a customer. Mark it Completed on the order page to record the sale.</p>
      </div>

      {/* Customer */}
      <section className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col gap-3">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Customer</p>
        <div className="flex gap-2">
          <input
            value={phone}
            onChange={e => { setPhone(e.target.value); setLookedUp(false); setFound(null); }}
            onKeyDown={e => { if (e.key === 'Enter') lookupPhone(); }}
            inputMode="tel"
            placeholder="Phone number (e.g. 09xxxxxxxxx)"
            className="flex-1 min-w-0 rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400"
          />
          <button onClick={lookupPhone} disabled={!phone.trim() || lookingUp}
            className="shrink-0 flex items-center gap-1.5 px-4 rounded-xl text-sm font-bold text-white disabled:opacity-50"
            style={{ backgroundColor: PRIMARY }}>
            {lookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Find
          </button>
        </div>
        {lookedUp && found && (
          <div className="flex items-center gap-2 text-sm rounded-xl bg-emerald-50 text-emerald-700 px-3 py-2.5">
            <UserCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">Existing customer: <b>{found.name}</b></span>
          </div>
        )}
        {lookedUp && !found && (
          <>
            <div className="flex items-center gap-2 text-sm rounded-xl bg-amber-50 text-amber-700 px-3 py-2.5">
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>No account with this phone. A new customer account will be created.</span>
            </div>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Customer name"
              className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400" />
          </>
        )}
        {lookedUp && (
          <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Delivery address (optional)"
            className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400" />
        )}
      </section>

      {/* Products */}
      <section className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col gap-3">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Products</p>
        <div className="flex items-center gap-2.5 bg-gray-50 rounded-xl px-3.5 py-2.5">
          <Search className="w-4 h-4 text-gray-400 shrink-0" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search products..."
            className="flex-1 bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400" />
          {searching && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
        </div>
        <div className="flex flex-col divide-y divide-gray-50 max-h-72 overflow-y-auto">
          {results.length === 0 && !searching && <p className="text-sm text-gray-400 py-3 text-center">No products found.</p>}
          {results.map(p => (
            <div key={p.id} className="py-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-3">
                {p.imageUrl
                  ? <img src={p.imageUrl} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                  : <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center shrink-0"><Package className="w-4 h-4 text-gray-400" /></div>}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-800 truncate">{p.name}</p>
                  {p.sizes.length === 0 && <p className="text-xs text-gray-400">{p.price.toLocaleString()} Ks · Stock {p.stock}</p>}
                </div>
                {p.sizes.length === 0 && (
                  <button onClick={() => addToCart(p, null)} disabled={p.stock < 1}
                    className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border disabled:opacity-40"
                    style={{ borderColor: PRIMARY, color: PRIMARY }}>
                    <Plus className="w-3.5 h-3.5" /> {p.stock < 1 ? 'Out of stock' : 'Add'}
                  </button>
                )}
              </div>
              {p.sizes.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pl-13">
                  {p.sizes.map(s => (
                    <button key={s.id} onClick={() => addToCart(p, s)} disabled={s.stock < 1}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-gray-200 text-gray-600 hover:border-teal-400 disabled:opacity-40">
                      {s.label} · {(s.priceOverride ?? p.price).toLocaleString()} Ks · Stock {s.stock}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Cart */}
      <section className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col gap-3">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Order items</p>
        {cart.length === 0 && <p className="text-sm text-gray-400">No items yet. Add products above.</p>}
        {cart.map(l => (
          <div key={l.key} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-800 truncate">{l.product.name}{l.size ? ` (${l.size.label})` : ''}</p>
              <p className="text-xs text-gray-400">{unitPrice(l).toLocaleString()} Ks each</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button onClick={() => setQty(l.key, l.quantity - 1)} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
              <span className="w-8 text-center text-sm font-bold">{l.quantity}</span>
              <button onClick={() => setQty(l.key, l.quantity + 1)} disabled={l.quantity >= lineStock(l)} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center disabled:opacity-40"><Plus className="w-3.5 h-3.5" /></button>
            </div>
            <p className="w-24 text-right text-sm font-bold text-gray-800 shrink-0">{(unitPrice(l) * l.quantity).toLocaleString()} Ks</p>
            <button onClick={() => setCart(c => c.filter(x => x.key !== l.key))} className="shrink-0 text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        {cart.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-100 pt-3">
            <span className="text-sm font-semibold text-gray-500">Total</span>
            <span className="text-lg font-bold text-gray-800">{total.toLocaleString()} Ks</span>
          </div>
        )}
      </section>

      {/* Payment + status */}
      <section className="bg-white rounded-2xl border border-gray-100 p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Payment method</label>
          <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}
            className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400 bg-white">
            <option value="">— Not set —</option>
            {methods.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</label>
          <select value={status} onChange={e => setStatus(e.target.value as 'CONFIRMED' | 'PENDING')}
            className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400 bg-white">
            <option value="CONFIRMED">Confirmed</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
        <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Note (optional)"
          className="sm:col-span-2 rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-400 resize-none" />
      </section>

      {error && <p className="text-sm font-medium text-red-500">{error}</p>}

      <button onClick={submit} disabled={!canSubmit}
        className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
        style={{ backgroundColor: PRIMARY }}>
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        Create order{cart.length > 0 ? ` · ${total.toLocaleString()} Ks` : ''}
      </button>
    </div>
  );
}
