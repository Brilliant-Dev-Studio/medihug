'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  LayoutDashboard, Users, Stethoscope, ShoppingBag,
  Calendar, FileText, BarChart2, Settings, LogOut,
  ShieldCheck, Menu, X, ChevronRight, ChevronDown, Building2, Tags, BookOpen, Layers, Megaphone, Image as ImageIcon,
  Bell, CalendarClock, Headset, HeartPulse, Store, ClipboardCheck,
  Percent, CreditCard, Receipt, PieChart, Undo2, Scale, Target, TrendingUp,
  ArrowLeftRight, History, Trash2, ClipboardList, MessageSquareQuote, Coins, Globe, HeartHandshake,
  Truck, PackagePlus, ShoppingCart,
  Shield, Package, UserCog, UserPlus, DollarSign, SlidersHorizontal,
  Building, Users2, MessageCircle, GraduationCap, Network, FolderOpen, Send,
  type LucideIcon,
} from 'lucide-react';
import { RealtimeProvider } from '@/components/RealtimeProvider';
import { NotificationBellButton } from '@/components/NotificationBell';
import { hasPermission, type Permission } from '@/lib/permissions';

const PRIMARY = '#2ab5ad';
const DARK    = '#1a9990';

interface NavChild {
  href: string;
  icon: LucideIcon;
  mm: string;
  en: string;
  perm?: Permission;
}

interface NavItem extends NavChild {
  children?: NavChild[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const CS = '/admin/coming-soon';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  CO_ADMIN: 'Co-Admin',
  PARTNER_MANAGER: 'Partner Manager',
  POS_ADMIN: 'POS Admin',
  SUPPORT_ADMIN: 'Support Admin',
  MODERATOR: 'Moderator',
};

const navGroups: NavGroup[] = [
  {
    label: 'Main',
    items: [
      { href: '/admin/dashboard', icon: LayoutDashboard, mm: 'Dashboard',       en: 'Dashboard', perm: 'dashboard.view' as Permission },
      { href: '/admin/reports',  icon: BarChart2,       mm: 'အစီရင်ခံစာ',       en: 'Reports', perm: 'dashboard.view' as Permission },
      { href: '/admin/notifications', icon: Bell,        mm: 'အသိပေးချက်များ',   en: 'Notifications' },
      { href: '/admin/support',   icon: Headset,         mm: 'Customer Support',  en: 'Customer Support', perm: 'support.manage' as Permission },
      { href: '/admin/users',     icon: Users,           mm: 'လူနာများ',         en: 'Patients', perm: 'dashboard.view' as Permission },
    ],
  },
  {
    label: 'POS & Inventory',
    items: [
      { href: '/admin/pos',                     icon: LayoutDashboard, mm: 'ခြုံငုံကြည့်ရှုမှု',    en: 'Overview',     perm: 'pos.manage' as Permission },
      { href: '/admin/sales',                   icon: ShoppingCart,    mm: 'ရောင်းချမှုများ',       en: 'Sales',        perm: 'pos.manage' as Permission },
      { href: '/admin/orders',                  icon: ShoppingBag,     mm: 'အော်ဒါများ',           en: 'Orders',       perm: 'pos.manage' as Permission },
      { href: '/admin/products',                icon: ShoppingBag,     mm: 'ကုန်ပစ္စည်းနှင့် ဝန်ဆောင်မှုများ', en: 'Products', perm: 'dashboard.view' as Permission },
      { href: '/admin/product-categories',      icon: Layers,          mm: 'Category',              en: 'Categories',   perm: 'dashboard.view' as Permission },
      { href: '/admin/purchases',               icon: PackagePlus,     mm: 'ဝယ်ယူမှုများ',         en: 'Purchases',    perm: 'pos.manage' as Permission },
      { href: '/admin/suppliers',               icon: Truck,           mm: 'ပေးသွင်းသူများ',       en: 'Suppliers',    perm: 'pos.manage' as Permission },
      { href: '/admin/stores',                  icon: Store,           mm: 'စတိုလ်များ',           en: 'Stores',       perm: 'pos.manage' as Permission },
      { href: '/admin/inventory/stock-ledger',  icon: History,         mm: 'ကုန်ပစ္စည်း မှတ်တမ်း', en: 'Stock Ledger', perm: 'pos.manage' as Permission },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/admin/finance/revenue-ledger',  icon: Layers,         mm: 'ဝင်ငွေ Ledger',         en: 'Revenue Ledger',      perm: 'pos.manage' as Permission },
      { href: '/admin/finance/rules',           icon: Percent,        mm: 'ကော်မရှင်စည်းမျဉ်း',     en: 'Commission Rules',    perm: 'pos.manage' as Permission },
      { href: '/admin/finance/expenses',        icon: Receipt,        mm: 'အသုံးစရိတ်',           en: 'Expenses',            perm: 'pos.manage' as Permission },
      { href: '/admin/finance/pnl',             icon: PieChart,       mm: 'အမြတ်/အရှုံး',          en: 'P&L',                 perm: 'pos.manage' as Permission },
      { href: '/admin/finance/partners',        icon: Building2,      mm: 'Partner အမြတ်/အရှုံး',  en: 'Partner P&L',         perm: 'pos.manage' as Permission },
      { href: '/admin/finance/products',        icon: Package,        mm: 'Product အမြတ်/အရှုံး',  en: 'Product P&L',         perm: 'pos.manage' as Permission },
      { href: '/admin/finance/refunds',         icon: Undo2,          mm: 'ငွေပြန်အမ်း',           en: 'Refunds',             perm: 'pos.manage' as Permission },
      { href: '/admin/finance/reconciliation',  icon: Scale,          mm: 'ငွေစာရင်းချိန်ညှိခြင်း', en: 'Reconciliation',      perm: 'pos.manage' as Permission },
      { href: '/admin/finance/cashflow',        icon: ArrowLeftRight, mm: 'ငွေသားစီးဆင်းမှု',      en: 'Cash Flow',           perm: 'pos.manage' as Permission },
      { href: '/admin/finance/payment-methods', icon: CreditCard,     mm: 'ငွေပေးချေမှုနည်းလမ်း',   en: 'Payment Methods',     perm: 'pos.manage' as Permission },
      { href: '/admin/finance/budget',          icon: Target,         mm: 'ဘတ်ဂျက်',               en: 'Budget vs Actual',    perm: 'pos.manage' as Permission },
      { href: '/admin/finance/forecast',        icon: TrendingUp,     mm: 'ခန့်မှန်းချက်',          en: 'Forecast',            perm: 'pos.manage' as Permission },
      { href: '/admin/finance/revenue',         icon: Megaphone,      mm: 'Program/Ads ဝင်ငွေ',    en: 'Program/Ads Revenue', perm: 'pos.manage' as Permission },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { href: '/admin/system-vouchers', icon: Percent,   mm: 'လျှော့စျေး ကုဒ်များ',  en: 'Discount Codes', perm: 'pos.manage' as Permission },
      { href: '/admin/special-offers',  icon: Megaphone, mm: 'အထူးပရိုမိုးရှင်း',    en: 'Special Offers', perm: 'dashboard.view' as Permission },
      { href: '/admin/ads',             icon: ImageIcon, mm: 'ကြော်ငြာများ',        en: 'Ads', perm: 'dashboard.view' as Permission },
      { href: '/admin/points', icon: Coins, mm: 'ပွိုင့်များ', en: 'Points', perm: 'dashboard.view' as Permission,
        children: [
          { href: '/admin/points/report',   icon: Users,    mm: 'အစီရင်ခံစာ', en: 'Report' },
          { href: '/admin/points/ledger',   icon: History,  mm: 'ပွိုင့် မှတ်တမ်း', en: 'Ledger' },
          { href: '/admin/points/settings', icon: Settings, mm: 'ဆက်တင်',    en: 'Settings', perm: 'settings.manage' as Permission },
        ],
      },
    ],
  },
  {
    label: 'Medihug Services',
    items: [
      { href: '/admin/healthcare-programs', icon: HeartPulse, mm: 'ကျန်းမာရေး အစီအစဉ်များ', en: 'Healthcare Programs', perm: 'dashboard.view' as Permission },
      { href: '/admin/program-categories',  icon: Layers,     mm: 'Program Category',       en: 'Program Categories', perm: 'dashboard.view' as Permission },
      { href: CS,                           icon: Package,    mm: 'ဝန်ဆောင်မှု အစုံ',       en: 'Service Packages', perm: 'dashboard.view' as Permission },
    ],
  },
  {
    label: 'Medical',
    items: [
      { href: '/admin/doctors',              icon: Stethoscope,    mm: 'ဆရာဝန်များ',              en: 'Doctors', perm: 'partners.manage' as Permission },
      { href: '/admin/specialties',          icon: Tags,           mm: 'အထူးကုဌာနများ',           en: 'Specialties', perm: 'partners.manage' as Permission },
      { href: '/admin/appointments',         icon: Calendar,       mm: 'ချိန်းဆိုမှုများ',        en: 'Appointments', perm: 'dashboard.view' as Permission },
      { href: '/admin/custom-time-requests', icon: CalendarClock,  mm: 'အထူးအချိန်တောင်းဆိုမှုများ', en: 'Custom Time Requests', perm: 'dashboard.view' as Permission },
      { href: '/admin/medical-records',      icon: ClipboardList,  mm: 'ဆေးမှတ်တမ်းများ',          en: 'Medical Records', perm: 'dashboard.view' as Permission },
      { href: '/admin/program-enrollments',  icon: ClipboardCheck, mm: 'အစီအစဉ် ဆေးမှတ်တမ်းများ', en: 'Program Enrollments', perm: 'dashboard.view' as Permission },
    ],
  },
  {
    label: 'Partner Management',
    items: [
      { href: '/admin/clinics',                icon: Building2, mm: 'မိတ်ဖက်များ',              en: 'Partners', perm: 'partners.manage' as Permission },
      { href: '/admin/international-partners', icon: Globe,     mm: 'နိုင်ငံတကာ မိတ်ဖက်များ',   en: 'International Partners', perm: 'partners.manage' as Permission },
      { href: '/admin/medical-requests',       icon: Send,      mm: 'ဆေးကုသမှု တောင်းဆိုမှုများ', en: 'Medical Requests', perm: 'partners.manage' as Permission },
      { href: '/admin/partner-types',          icon: Tags,      mm: 'မိတ်ဖက် အမျိုးအစားများ',   en: 'Partner Types', perm: 'partners.manage' as Permission },
      { href: CS,                              icon: UserCog,   mm: 'မိတ်ဖက် ရာထူးများ',        en: 'Partner Roles', perm: 'partners.manage' as Permission },
      { href: '/admin/partner-qr',              icon: UserPlus,  mm: 'ညွှန်းဆိုမှုများ',         en: 'Referrals', perm: 'partners.manage' as Permission },
      { href: CS,                              icon: DollarSign, mm: 'ဝင်ငွေများ',              en: 'Earnings', perm: 'partners.manage' as Permission },
      { href: CS,                              icon: SlidersHorizontal, mm: 'ကော်မရှင် ဆက်တင်', en: 'Commission Settings', perm: 'partners.manage' as Permission },
    ],
  },
  {
    label: 'Community',
    items: [
      { href: CS, icon: Building,       mm: 'အသင်းအဖွဲ့များ',        en: 'Community Organizations', perm: 'dashboard.view' as Permission },
      { href: CS, icon: MessageCircle,  mm: 'အုပ်စုများ',             en: 'Groups / Group Chats', perm: 'dashboard.view' as Permission },
      { href: CS, icon: Users2,         mm: 'လူနာ အသိုင်းအဝိုင်းများ', en: 'Patient Communities', perm: 'dashboard.view' as Permission },
      { href: CS, icon: Network,        mm: 'အသိုင်းအဝိုင်း စီမံခန့်ခွဲမှု', en: 'Community Management', perm: 'dashboard.view' as Permission },
    ],
  },
  {
    label: 'Content',
    items: [
      { href: '/admin/blogs',              icon: FileText,        mm: 'ဆောင်းပါးများ',      en: 'Blogs', perm: 'dashboard.view' as Permission },
      { href: '/admin/blog-categories',    icon: BookOpen,        mm: 'Blog Categories',    en: 'Blog Categories', perm: 'dashboard.view' as Permission },
      { href: CS,                          icon: GraduationCap,   mm: 'ကျန်းမာရေး ပညာပေး', en: 'Health Education', perm: 'dashboard.view' as Permission },
      { href: CS,                          icon: FolderOpen,      mm: 'မီဒီယာ',             en: 'Media / Resources', perm: 'dashboard.view' as Permission },
      { href: '/admin/community-partners', icon: HeartHandshake,  mm: 'အစိုးရဆေးရုံ၊ အသင်းများ', en: 'Government Hospitals & Charities', perm: 'dashboard.view' as Permission },
      { href: '/admin/testimonials',       icon: MessageSquareQuote, mm: 'သုံးသပ်ချက်များ', en: 'Testimonials', perm: 'settings.manage' as Permission },
      { href: '/admin/records',            icon: FileText,        mm: 'မှတ်တမ်းများ',       en: 'Records', perm: 'dashboard.view' as Permission },
    ],
  },
  {
    label: 'System',
    items: [
      { href: CS,                         icon: Shield,   mm: 'အခန်းကဏ္ဍနှင့် ခွင့်ပြုချက်', en: 'Roles & Permissions', perm: 'admins.manage' as Permission },
      { href: '/admin/finance/audit-log', icon: History,  mm: 'မှတ်တမ်း Log',              en: 'Audit Log', perm: 'pos.manage' as Permission },
      { href: '/admin/deletion-requests', icon: Trash2,   mm: 'ဖျက်ရန် တောင်းဆိုမှုများ',  en: 'Deletion Requests', perm: 'pos.delete' as Permission },
      { href: '/admin/settings',          icon: Settings, mm: 'ဆက်တင်',                    en: 'Settings', perm: 'admins.manage' as Permission },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const [open, setOpen]     = useState(false);
  const [supportUnread, setSupportUnread] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [role, setRole]     = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [me, setMe] = useState<{ name?: string; phone?: string } | null>(null);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    fetch('/api/admin/me').then(r => r.json()).then(d => {
      setRole(d.admin?.role ?? null);
      setMe(d.admin ? { name: d.admin.name, phone: d.admin.phone } : null);
      setRoleLoading(false);
    }).catch(() => setRoleLoading(false));
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    if (!role || !hasPermission(role, 'support.manage')) return;
    let cancelled = false;
    async function poll() {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/admin/support/unread');
        const data = await res.json();
        if (!cancelled) setSupportUnread((data.count ?? 0) > 0);
      } catch {}
    }
    poll();
    const interval = setInterval(poll, 10000);
    document.addEventListener('visibilitychange', poll);
    return () => { cancelled = true; clearInterval(interval); document.removeEventListener('visibilitychange', poll); };
  }, [pathname, role]);

  useEffect(() => {
    if (pathname === '/admin/login' || roleLoading) return;
    if (role === 'MODERATOR' && !pathname.startsWith('/admin/moderate')) {
      router.replace('/admin/moderate');
    }
  }, [pathname, role, roleLoading, router]);

  const visibleNavGroups = navGroups
    .map(g => ({
      ...g,
      items: g.items
        .filter(item => !item.perm || !role || hasPermission(role, item.perm))
        .map(item => ('children' in item && item.children)
          ? { ...item, children: item.children.filter(c => !('perm' in c) || !role || hasPermission(role, (c as { perm: Permission }).perm)) }
          : item),
    }))
    .filter(g => g.items.length > 0);

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
  };

  if (pathname === '/admin/login') return <>{children}</>;

  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : '';
  const displayName = me?.name?.trim() || roleLabel || 'Admin';

  // A plain element, not a component defined here: a component declared inside AdminLayout gets a
  // new identity on every render, so React remounted the whole sidebar (and reset its scroll to
  // the top) each time the page or any layout state changed.
  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.12)' }}>
            <Image src="/medihug-logo.png" alt="MediHug" width={36} height={36} className="object-contain w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-tight">MediHug</p>
            <div className="flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-2.5 h-2.5 text-teal-400" />
              <p className="text-[10px] text-teal-400 leading-tight font-semibold">{roleLabel}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto flex flex-col gap-5">
        {visibleNavGroups.map(group => (
          <div key={group.label}>
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-3 mb-1.5">{group.label}</p>
            {group.items.map(item => {
              const { href, icon: Icon, en, children } = item;
              const active = pathname === href || pathname.startsWith(href + '/');
              const childActive = !!children?.some(c => pathname === c.href || pathname.startsWith(c.href + '/'));
              const isOpen = expanded.has(href) || childActive;

              if (!children) {
                return (
                  <Link
                    key={`${group.label}-${en}`}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all mb-0.5"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.15)' : 'transparent',
                      color: active ? '#fff' : 'rgba(255,255,255,0.5)',
                    }}
                  >
                    <span className="relative shrink-0">
                      <Icon className="w-4 h-4" />
                      {href === '/admin/support' && supportUnread && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500" />
                      )}
                    </span>
                    <span>{en}</span>
                    {active && <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-60" />}
                  </Link>
                );
              }

              return (
                <div key={`${group.label}-${en}`} className="mb-0.5">
                  <div
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={{
                      backgroundColor: active || childActive ? 'rgba(255,255,255,0.15)' : 'transparent',
                      color: active || childActive ? '#fff' : 'rgba(255,255,255,0.5)',
                    }}
                  >
                    <Link href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 flex-1 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{en}</span>
                    </Link>
                    <button
                      onClick={() => setExpanded(prev => {
                        const next = new Set(prev);
                        if (next.has(href)) next.delete(href); else next.add(href);
                        return next;
                      })}
                      className="shrink-0 p-0.5"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="mt-0.5 ml-4 pl-3 border-l border-white/10 flex flex-col gap-0.5">
                      {children.map(c => {
                        const cActive = pathname === c.href || pathname.startsWith(c.href + '/');
                        return (
                          <Link
                            key={c.href}
                            href={c.href}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all"
                            style={{
                              backgroundColor: cActive ? 'rgba(255,255,255,0.12)' : 'transparent',
                              color: cActive ? '#fff' : 'rgba(255,255,255,0.45)',
                            }}
                          >
                            <c.icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{c.en}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User + logout */}
      <div className="px-3 py-4 border-t border-white/10">
        <div className="flex items-center gap-3 px-3 py-2.5 mb-1">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ background: 'rgba(255,255,255,0.2)' }}>
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">{displayName}</p>
            <p className="text-[10px] text-white/40 truncate">{me?.phone ?? ''}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all w-full"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <RealtimeProvider role="admin">
    <div className="min-h-screen bg-gray-100 flex">

      {/* ── Desktop sidebar ── */}
      <aside
        className="hidden lg:flex flex-col fixed left-0 top-0 h-screen w-60 z-50 print:hidden"
        style={{ background: `linear-gradient(180deg, #1e2d3d 0%, #162030 100%)` }}
      >
        {sidebarContent}
      </aside>

      {/* ── Mobile sidebar overlay ── */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex print:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative w-64 h-full z-10 flex flex-col"
            style={{ background: `linear-gradient(180deg, #1e2d3d 0%, #162030 100%)` }}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* ── Main ── */}
      <div className="flex-1 lg:ml-60 flex flex-col min-h-screen print:ml-0">

        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-white border-b border-gray-200 px-4 lg:px-6 py-3.5 flex items-center gap-4 print:hidden">
          <button onClick={() => setOpen(true)} className="lg:hidden w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500">
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-gray-800">
              {navGroups.flatMap(g => g.items).flatMap(i => [i, ...(i.children ?? [])]).find(i => pathname === i.href || pathname.startsWith(i.href + '/'))?.en ?? 'Admin Portal'}
            </p>
            <p className="text-[11px] text-gray-400 leading-none mt-0.5">MediHug {roleLabel}</p>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBellButton />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
    </RealtimeProvider>
  );
}
