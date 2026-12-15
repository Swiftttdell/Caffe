import { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Search, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { formatPrice } from '../../data/menuData'
import { formatFinanceDate, localDateValue, PAYMENT_METHODS } from './utils'

function FinanceSummary({ title, entries }) {
  const income = entries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + entry.amount, 0)
  const expense = entries.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + entry.amount, 0)
  const balance = income - expense
  const costOfGoods = entries.filter(entry => entry.type === 'expense' && entry.category === 'Bahan baku')
    .reduce((sum, entry) => sum + entry.amount, 0)
  const operatingExpenses = expense - costOfGoods

  return (
    <article className="finance-summary">
      <div className="finance-summary__heading"><span>{title}</span><small>{entries.length} transaksi</small></div>
      <div className="finance-summary__row finance-summary__row--income"><span><ArrowUpRight size={15} /> Pemasukan</span><strong>{formatPrice(income)}</strong></div>
      <div className="finance-summary__row finance-summary__row--expense"><span><ArrowDownRight size={15} /> Pengeluaran</span><strong>{formatPrice(expense)}</strong></div>
      <div className="finance-summary__detail"><span>HPP · bahan baku</span><strong>{formatPrice(costOfGoods)}</strong></div>
      <div className="finance-summary__detail"><span>Beban operasional</span><strong>{formatPrice(operatingExpenses)}</strong></div>
      <div className="finance-summary__balance"><span>Selisih bersih</span><strong className={balance < 0 ? 'is-negative' : ''}>{formatPrice(balance)}</strong></div>
      {expense === 0 && <p className="finance-summary__notice">Belum ada pengeluaran dicatat pada periode ini.</p>}
    </article>
  )
}

function FinancePaymentSummary({ entries, title }) {
  const methods = PAYMENT_METHODS.map(method => {
    const methodEntries = entries.filter(entry => entry.paymentMethod === method)
    const income = methodEntries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + entry.amount, 0)
    const expense = methodEntries.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + entry.amount, 0)
    return { method, income, expense, net: income - expense, count: methodEntries.length }
  })

  return (
    <section className="finance-panel finance-payment-summary">
      <div className="finance-panel__heading">
        <div><h2>Ringkasan metode pembayaran</h2><p>{title} · total transaksi masuk dan keluar per metode.</p></div>
      </div>
      <div className="finance-table-wrap">
        <table className="finance-table">
          <thead><tr><th>Metode</th><th>Masuk</th><th>Keluar</th><th>Selisih</th><th>Transaksi</th></tr></thead>
          <tbody>{methods.map(item => (
            <tr key={item.method}>
              <td><strong>{item.method}</strong></td>
              <td className="finance-amount--income">{formatPrice(item.income)}</td>
              <td className="finance-amount--expense">{formatPrice(item.expense)}</td>
              <td>{formatPrice(item.net)}</td>
              <td>{item.count}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
}

function FinanceChart({ entries }) {
  if (entries.length === 0) {
    return (
      <div className="finance-chart finance-chart--empty" role="img" aria-label="Belum ada transaksi keuangan dalam 30 hari terakhir">
        <Wallet size={22} />
        <span>Belum ada aktivitas keuangan dalam 30 hari terakhir.</span>
      </div>
    )
  }

  const days = Array.from({ length: 30 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (29 - index))
    return localDateValue(date)
  })
  const totals = days.map(date => {
    const dailyEntries = entries.filter(entry => entry.date === date)
    return {
      date,
      income: dailyEntries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + entry.amount, 0),
      expense: dailyEntries.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + entry.amount, 0),
    }
  })
  const maxValue = Math.max(1, ...totals.flatMap(day => [day.income, day.expense]))

  return (
    <div className="finance-chart" role="img" aria-label="Grafik pemasukan dan pengeluaran 30 hari terakhir">
      <div className="finance-chart__legend"><span><i className="finance-chart__swatch--income" />Pemasukan</span><span><i className="finance-chart__swatch--expense" />Pengeluaran</span></div>
      <div className="finance-chart__bars">
        {totals.map((day, index) => (
          <div className="finance-chart__day" key={day.date} title={`${formatFinanceDate(day.date)} · Pemasukan ${formatPrice(day.income)} · Pengeluaran ${formatPrice(day.expense)}`}>
            <div className="finance-chart__pair">
              <i className="finance-chart__bar--income" style={{ height: `${Math.max(day.income ? 4 : 0, day.income / maxValue * 100)}%` }} />
              <i className="finance-chart__bar--expense" style={{ height: `${Math.max(day.expense ? 4 : 0, day.expense / maxValue * 100)}%` }} />
            </div>
            {(index === 0 || index === 29 || index % 5 === 4) && <small>{new Date(`${day.date}T00:00:00`).getDate()}</small>}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function FinancePage({
  entries, error, query, setQuery, typeFilter, setTypeFilter, savingId, onDelete,
}) {
  const today = localDateValue()
  const [periodStart, setPeriodStart] = useState(() => {
    const start = new Date()
    start.setDate(start.getDate() - 29)
    return localDateValue(start)
  })
  const [periodEnd, setPeriodEnd] = useState(today)
  const firstDay = new Date()
  firstDay.setHours(0, 0, 0, 0)
  firstDay.setDate(firstDay.getDate() - 29)
  const startDate = localDateValue(firstDay)
  const todayEntries = entries.filter(entry => entry.date === today)
  const last30Days = entries.filter(entry => entry.date >= startDate && entry.date <= today)
  const hasValidPeriod = periodStart && periodEnd && periodStart <= periodEnd
  const periodEntries = hasValidPeriod
    ? entries.filter(entry => entry.date >= periodStart && entry.date <= periodEnd)
    : []
  const periodLabel = hasValidPeriod
    ? `${formatFinanceDate(periodStart)} – ${formatFinanceDate(periodEnd)}`
    : 'Periode tanggal tidak valid'
  const visibleEntries = entries.filter(entry => {
    const matchesType = typeFilter === 'all' || entry.type === typeFilter
    const matchesQuery = `${entry.description} ${entry.category} ${entry.reference} ${entry.paymentMethod}`
      .toLowerCase().includes(query.toLowerCase())
    return matchesType && matchesQuery
  }).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''))

  return (
    <div className="finance-page">
      <section className="finance-period-filter">
        <div><strong>Periode rekap</strong><span>Atur rentang tanggal untuk ringkasan metode pembayaran.</span></div>
        <label><span>Dari</span><input aria-label="Tanggal awal periode keuangan" type="date" max={periodEnd || undefined} value={periodStart} onChange={event => setPeriodStart(event.target.value)} /></label>
        <label><span>Sampai</span><input aria-label="Tanggal akhir periode keuangan" type="date" min={periodStart || undefined} max={today} value={periodEnd} onChange={event => setPeriodEnd(event.target.value)} /></label>
      </section>
      <section className="finance-panel finance-chart-panel">
        <div className="finance-panel__heading">
          <div><h2>Arus kas</h2><p>Perbandingan transaksi harian · 30 hari terakhir</p></div>
          <span><TrendingUp size={15} /> {last30Days.length} transaksi</span>
        </div>
        <FinanceChart entries={last30Days} />
      </section>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!hasValidPeriod && <p className="admin-error" role="alert">Tanggal awal harus sama dengan atau sebelum tanggal akhir.</p>}
      <div className="finance-overview-grid">
        <section className="finance-periods finance-periods--single">
          <FinanceSummary title="Hari ini" entries={todayEntries} />
        </section>
        <FinancePaymentSummary entries={periodEntries} title={periodLabel} />
      </div>

      <section className="finance-panel finance-transactions">
        <div className="finance-panel__heading finance-transactions__heading">
          <div><h2>Riwayat transaksi</h2><p>{visibleEntries.length} catatan keuangan</p></div>
          <div className="finance-list-tools">
            <label className="admin-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari transaksi..." /></label>
            <select aria-label="Filter transaksi" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
              <option value="all">Semua</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option>
            </select>
          </div>
        </div>
        {visibleEntries.length === 0 ? (
          <div className="finance-empty">
            <Wallet size={23} />
            <p>{entries.length ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi yang dicatat.'}</p>
            <span>{entries.length ? 'Coba ubah kata kunci atau jenis transaksi.' : 'Pesanan yang dibayar dan pembelian stok akan muncul di sini.'}</span>
          </div>
        ) : (
          <div className="finance-table-wrap">
            <table className="finance-table">
              <thead><tr><th>Tanggal</th><th>Transaksi</th><th>Kategori</th><th>Metode</th><th>Nominal</th><th /></tr></thead>
              <tbody>{visibleEntries.map(entry => (
                <tr key={entry.id}>
                  <td>{formatFinanceDate(entry.date)}</td>
                  <td><strong>{entry.description}</strong>{entry.reference && <small>Ref: {entry.reference}</small>}</td>
                  <td><span className="finance-category">{entry.category === 'Bahan baku' ? 'Bahan baku / HPP' : entry.category}</span></td>
                  <td>{entry.paymentMethod}</td>
                  <td className={entry.type === 'income' ? 'finance-amount--income' : 'finance-amount--expense'}>
                    {entry.type === 'income' ? '+' : '−'} {formatPrice(entry.amount)}
                  </td>
                  <td><button className="finance-delete" type="button" aria-label={`Hapus ${entry.description}`} disabled={savingId === entry.id} onClick={() => onDelete(entry)}><Trash2 size={15} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
