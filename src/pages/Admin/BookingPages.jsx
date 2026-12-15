import {
  CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Download,
  Package, RefreshCw, Search, Users, Wallet,
} from 'lucide-react'
import { BOOKING_STATUSES } from '../../data/bookingStore'
import { formatPrice } from '../../data/menuData'
import { formatBookingDate, localDateValue } from './utils'

export function BookingStatus({ status }) {
  const entry = BOOKING_STATUSES.find(item => item.id === status)
  return <span className={`admin-record-status admin-record-status--${status}`}>{entry?.label || status}</span>
}

function BookingRecord({ booking, onAdvance, isUpdating }) {
  const statusIndex = BOOKING_STATUSES.findIndex(item => item.id === booking.status)
  const nextStatus = BOOKING_STATUSES[statusIndex + 1]

  return (
    <article className="admin-record">
      <div className="admin-record__main">
        <div className="admin-record__identity">
          <span className="admin-record__icon"><Users size={18} /></span>
          <div>
            <h2>{booking.name}</h2>
            <p>{booking.id} <span>·</span> {booking.phone}</p>
          </div>
        </div>
        <BookingStatus status={booking.status} />
      </div>
      <div className="admin-record__details">
        <span><CalendarDays size={15} />{formatBookingDate(booking.date)}</span>
        <span><Clock3 size={15} />{booking.time} · {booking.duration}</span>
        <span><Users size={15} />{booking.guests} orang</span>
      </div>
      {booking.games?.length > 0 && <p className="admin-record__note"><strong>Game:</strong> {booking.games.join(', ')}</p>}
      {booking.notes && <p className="admin-record__note"><strong>Catatan:</strong> {booking.notes}</p>}
      {nextStatus && (
        <div className="admin-record__action">
          <span>Langkah berikutnya: <strong>{nextStatus.label}</strong></span>
          <button type="button" disabled={isUpdating} onClick={() => onAdvance(booking, nextStatus.id)}>
            {isUpdating ? 'Menyimpan...' : nextStatus.action}<ChevronRight size={15} />
          </button>
        </div>
      )}
      {!nextStatus && <p className="admin-record__complete"><Check size={15} /> Pelayanan selesai</p>}
    </article>
  )
}

export function OverviewPage({ bookings, financeEntries, inventory }) {
  const today = localDateValue()
  const activeBookings = bookings.filter(booking => booking.status !== 'completed')
  const todayBookings = bookings.filter(booking => booking.date === today)
  const monthEntries = financeEntries.filter(entry => entry.date.slice(0, 7) === today.slice(0, 7))
  const monthNet = monthEntries.reduce((sum, entry) => sum + (entry.type === 'income' ? entry.amount : -entry.amount), 0)
  const lowStock = inventory.filter(item => item.quantity <= item.minimum)
  const upcoming = bookings
    .filter(booking => booking.date >= today && booking.status !== 'completed')
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5)

  return (
    <>
      <div className="admin-heading">
        <div><span className="admin-eyebrow">RINGKASAN OPERASIONAL</span><h1>Dashboard ChezNous</h1><p>Pantau booking, keuangan, dan stok dalam satu tempat.</p></div>
      </div>
      <section className="admin-overview-grid">
        <article className="admin-overview-card"><span><CalendarDays size={18} />Booking hari ini</span><strong>{todayBookings.length}</strong><small>{activeBookings.length} booking aktif</small></article>
        <article className="admin-overview-card"><span><Wallet size={18} />Keuangan bulan ini</span><strong>{formatPrice(monthNet)}</strong><small>{monthEntries.length} transaksi tercatat</small></article>
        <article className={`admin-overview-card ${lowStock.length ? 'admin-overview-card--warning' : ''}`}><span><Package size={18} />Stok perlu dicek</span><strong>{lowStock.length}</strong><small>{lowStock.length ? lowStock.slice(0, 2).map(item => item.name).join(', ') : 'Semua stok aman'}</small></article>
      </section>
      <section className="admin-overview-panel">
        <div className="admin-list__heading"><div><h2>Booking mendatang</h2><p>Reservasi aktif berdasarkan tanggal dan jam.</p></div></div>
        {upcoming.length ? <div className="admin-record-list">{upcoming.map(booking => (
          <article className="admin-record admin-upcoming-record" key={booking.id}>
            <div className="admin-record__identity"><span className="admin-record__icon"><Users size={18} /></span><div><h2>{booking.name}</h2><p>{booking.id} · {booking.guests} orang</p></div></div>
            <div className="admin-upcoming-record__date"><strong>{formatBookingDate(booking.date)}</strong><span>{booking.time}</span></div>
            <BookingStatus status={booking.status} />
          </article>
        ))}</div> : <div className="admin-empty"><CalendarDays size={26} /><p>Belum ada booking aktif mendatang.</p></div>}
      </section>
    </>
  )
}

export function BookingCalendar({
  bookings, visibleBookings, query, setQuery, filter, setFilter, bookingDate,
  setBookingDate, calendarMonth, setCalendarMonth, isLoading, onRefresh,
  onExport, onAdvance, updatingId, error,
}) {
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(calendarMonth)
  const offset = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay()
  const dayCount = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate()
  const cells = [...Array(offset).fill(null), ...Array.from({ length: dayCount }, (_, index) => index + 1)]
  const bookingCounts = bookings.reduce((counts, booking) => {
    counts[booking.date] = (counts[booking.date] || 0) + 1
    return counts
  }, {})

  const changeMonth = amount => setCalendarMonth(current => new Date(current.getFullYear(), current.getMonth() + amount, 1))

  return (
    <>
      <div className="admin-heading">
        <div><span className="admin-eyebrow">DATA RESERVASI</span><h1>Booking &amp; Pelayanan</h1><p>Kelola alur pelayanan, cari booking, dan lihat reservasi di kalender.</p></div>
        <div className="admin-heading-actions">
          <div className="admin-count"><CalendarDays size={17} /><span><strong>{bookings.filter(item => item.status !== 'completed').length}</strong> booking aktif</span></div>
          <button type="button" className="finance-export" onClick={onExport}><Download size={15} /> Export CSV</button>
        </div>
      </div>
      <section className="admin-calendar-panel">
        <div className="admin-calendar-panel__heading">
          <div><h2>Kalender booking</h2><p>Pilih tanggal untuk melihat reservasi pada hari tersebut.</p></div>
          <div className="admin-calendar-month">
            <button type="button" aria-label="Bulan sebelumnya" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button>
            <strong>{monthLabel}</strong>
            <button type="button" aria-label="Bulan berikutnya" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button>
          </div>
        </div>
        <div className="admin-calendar-grid">
          {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(day => <span className="admin-calendar-weekday" key={day}>{day}</span>)}
          {cells.map((day, index) => {
            if (!day) return <span className="admin-calendar-empty" key={`empty-${index}`} />
            const date = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            return (
              <button type="button" key={date} className={`admin-calendar-day ${date === bookingDate ? 'selected' : ''}`} onClick={() => setBookingDate(date)}>
                <span>{day}</span>{bookingCounts[date] > 0 && <small>{bookingCounts[date]}</small>}
              </button>
            )
          })}
        </div>
      </section>
      <section className="admin-list">
        <div className="admin-list__heading">
          <div><h2>Catatan booking</h2><p>{visibleBookings.length} hasil · {bookingDate || 'semua tanggal'} · pembaruan otomatis</p></div>
          <div className="admin-list__tools">
            <label className="admin-search"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari nama, no. WA, ID..." /></label>
            <input aria-label="Filter tanggal booking" className="admin-date-filter" type="date" value={bookingDate} onChange={event => setBookingDate(event.target.value)} />
            <button type="button" className="admin-refresh" onClick={() => setBookingDate('')} aria-label="Tampilkan semua tanggal">Semua tanggal</button>
            <select aria-label="Filter booking" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="active">Booking aktif</option><option value="all">Semua status</option>
            </select>
            <button type="button" className="admin-refresh" onClick={onRefresh} disabled={isLoading} aria-label="Muat ulang data">
              <RefreshCw size={15} />{isLoading ? 'Memuat...' : 'Muat ulang'}
            </button>
          </div>
        </div>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {!error && visibleBookings.length === 0 && (
          <div className="admin-empty"><CalendarDays size={26} /><p>{bookings.length ? 'Tidak ada booking untuk filter ini.' : 'Belum ada data booking. Booking baru dari website akan muncul di sini.'}</p></div>
        )}
        {visibleBookings.length > 0 && <div className="admin-record-list">
          {visibleBookings.map(booking => <BookingRecord key={booking.id} booking={booking} onAdvance={onAdvance} isUpdating={updatingId === booking.id} />)}
        </div>}
      </section>
    </>
  )
}
