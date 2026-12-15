import {
  AlertTriangle, Banknote, CalendarDays, ChevronRight, Coffee,
  Gamepad2, LayoutDashboard, LogOut, Menu as MenuIcon, Package, RefreshCw,
  ShoppingBag, TrendingUp, Wallet, X,
} from 'lucide-react'

const PAGE_TITLES = {
  overview: 'Ringkasan',
  bookings: 'Booking & Pelayanan',
  orders: 'Pesanan',
  cashier: 'Kasir',
  finance: 'Keuangan',
  menu: 'Kelola Menu',
  games: 'Kelola Boardgame',
  inventory: 'Stok & Inventaris',
  promotions: 'Promo & Paket',
  activity: 'Log Aktivitas',
  settings: 'Pengaturan',
}

const NAVIGATION = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'bookings', label: 'Booking & Pelayanan', icon: CalendarDays },
  { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
  { id: 'cashier', label: 'Kasir', icon: Banknote },
  { id: 'finance', label: 'Keuangan', icon: Wallet },
  { id: 'menu', label: 'Kelola Menu', icon: Package },
  { id: 'games', label: 'Boardgame', icon: Gamepad2 },
  { id: 'inventory', label: 'Stok & Inventaris', icon: AlertTriangle },
  { id: 'promotions', label: 'Promo & Paket', icon: TrendingUp },
  { id: 'activity', label: 'Log Aktivitas', icon: RefreshCw },
  { id: 'settings', label: 'Pengaturan', icon: Coffee },
]

export default function AdminShell({
  adminUsername,
  activePage,
  setActivePage,
  isSidebarOpen,
  setIsSidebarOpen,
  sidebarToggleRef,
  orders,
  onLogout,
  closeSidebar,
  children,
}) {
  const pendingOrderCount = orders.filter(order => order.paymentStatus === 'pending').length

  return (
    <div className="admin-shell">
      <aside id="admin-navigation" className={`admin-sidebar admin-sidebar--fixed ${isSidebarOpen ? 'admin-sidebar--open' : ''}`}>
        <a className="admin-brand" href="/">
          <span className="admin-brand__mark"><Coffee size={21} /></span>
          <span><strong>ChezNous</strong><small>BOARDGAME CAFE</small></span>
        </a>
        <button type="button" className="admin-sidebar__close" aria-label="Tutup menu navigasi" onClick={closeSidebar}><X size={19} /></button>
        <p className="admin-nav-label">MENU ADMIN</p>
        {NAVIGATION.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} className={`admin-nav-item ${activePage === id ? 'active' : ''}`} onClick={() => { setActivePage(id); closeSidebar() }}>
            <Icon size={17} /><span>{label}</span>
            {id === 'cashier' && pendingOrderCount > 0 && (
              <span className="admin-nav-item__badge">{pendingOrderCount}</span>
            )}
          </button>
        ))}
        <div className="admin-sidebar__bottom">
          <button type="button" className="admin-logout admin-sidebar__logout-button" onClick={onLogout}><LogOut size={17} />Keluar dari dashboard</button>
          <div className="admin-sidebar__account">
            <div className="admin-profile"><span>{adminUsername.slice(0, 2).toUpperCase()}</span><strong>{adminUsername}</strong></div>
            <a className="admin-logout admin-sidebar__website" href="/"><LogOut size={17} /></a>
          </div>
        </div>
      </aside>
      <button type="button" className={`admin-sidebar-backdrop ${isSidebarOpen ? 'is-open' : ''}`} aria-label="Tutup menu navigasi" aria-hidden={!isSidebarOpen} tabIndex={isSidebarOpen ? 0 : -1} onClick={closeSidebar} />

      <main className="admin-main admin-main--sidebar-fixed">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button type="button" ref={sidebarToggleRef} className="admin-menu-toggle" aria-label={isSidebarOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'} aria-expanded={isSidebarOpen} aria-controls="admin-navigation" onClick={() => setIsSidebarOpen(open => !open)}><MenuIcon size={19} /></button>
            <div className="admin-topbar__breadcrumb"><span>Dashboard</span><ChevronRight size={14} /><strong>{PAGE_TITLES[activePage]}</strong></div>
          </div>
          <div className="admin-topbar__right">
            <span className="admin-topbar__date">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(new Date())}</span>
            <select className="admin-page-switch" aria-label="Pilih halaman admin" value={activePage} onChange={event => setActivePage(event.target.value)}>
              {NAVIGATION.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
            </select>
          </div>
        </header>
        <section className="admin-content">
          {children}
          <footer className="admin-footer">{activePage === 'finance' ? 'Pesanan tercatat sebagai pemasukan setelah admin mengonfirmasi pembayaran; pembelian stok otomatis menambah pengeluaran dan persediaan.' : 'Data dashboard tersimpan di browser ini dan tidak tersinkron ke perangkat lain.'}</footer>
        </section>
      </main>
    </div>
  )
}
