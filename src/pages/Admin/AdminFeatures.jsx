import { useEffect, useMemo, useState } from 'react'
import {
  Check, Clock3, DollarSign, Pencil, Plus, Search, Settings, Trash2,
} from 'lucide-react'
import {
  deletePromotion, getActivityLog, getAdminSettings, getPromotions,
  saveAdminSettings, savePromotion,
} from '../../data/bookingStore'
import { formatPrice } from '../../data/menuData'

function localDateValue() {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function useFeatureList(loader, fallback = []) {
  const [items, setItems] = useState(fallback)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    loader().then(records => {
      if (active) setItems(records)
    }).catch(loadError => {
      if (active) setError(loadError.message || 'Data gagal dimuat.')
    })
    return () => { active = false }
  }, [loader])
  return { items, setItems, error, setError }
}

function FeatureHeading({ eyebrow, title, description, count }) {
  return (
    <div className="admin-heading">
      <div><span className="admin-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
      {count !== undefined && <div className="admin-count"><span><strong>{count}</strong> data</span></div>}
    </div>
  )
}

function FeatureLayout({ form, list }) {
  return <div className="admin-feature-layout">{form}{list}</div>
}

function PromotionsPage() {
  const { items: promotions, setItems: setPromotions, error, setError } = useFeatureList(getPromotions)
  const emptyForm = () => ({ id: '', name: '', code: '', type: 'percentage', value: '', startsAt: localDateValue(), endsAt: localDateValue(), startTime: '00:00', endTime: '23:59', memberOnly: false, isActive: true })
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const submit = async event => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await savePromotion(form)
      setPromotions(current => form.id
        ? current.map(item => item.id === saved.id ? saved : item)
        : [saved, ...current])
      setForm(emptyForm())
      setNotice(form.id ? 'Promo berhasil diperbarui.' : 'Promo berhasil ditambahkan.')
    } catch (saveError) {
      setError(saveError.message || 'Promo gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async promotion => {
    try {
      const updated = await savePromotion({ ...promotion, isActive: !promotion.isActive })
      setPromotions(current => current.map(item => item.id === updated.id ? updated : item))
    } catch (saveError) {
      setError(saveError.message || 'Status promo gagal diperbarui.')
    }
  }

  const remove = async promotion => {
    if (!window.confirm(`Hapus promo "${promotion.name}"?`)) return
    try {
      await deletePromotion(promotion.id)
      setPromotions(current => current.filter(item => item.id !== promotion.id))
      if (form.id === promotion.id) setForm(emptyForm())
    } catch (deleteError) {
      setError(deleteError.message || 'Promo gagal dihapus.')
    }
  }

  const formPanel = (
    <form className="finance-panel admin-feature-form" onSubmit={submit}>
      <div className="finance-panel__heading"><div><h2>{form.id ? 'Edit promo' : 'Tambah promo'}</h2><p>Atur jenis nilai dan masa berlaku promo.</p></div></div>
      <label className="finance-field"><span>Nama promo <b>*</b></span><input required maxLength="100" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label>
      <label className="finance-field"><span>Kode promo <small>(opsional)</small></span><input maxLength="30" value={form.code} onChange={event => setForm(current => ({ ...current, code: event.target.value.toUpperCase() }))} /></label>
      <label className="finance-field"><span>Jenis promo</span><select value={form.type} onChange={event => setForm(current => ({ ...current, type: event.target.value }))}><option value="percentage">Diskon persen</option><option value="fixed">Potongan nominal</option><option value="package">Harga paket</option></select></label>
      <label className="finance-field"><span>{form.type === 'percentage' ? 'Diskon (%)' : form.type === 'package' ? 'Harga paket (Rp)' : 'Potongan (Rp)'} <b>*</b></span><input required type="number" min="1" max={form.type === 'percentage' ? '100' : '1000000000'} step="1" value={form.value} onChange={event => setForm(current => ({ ...current, value: event.target.value }))} /></label>
      <div className="finance-field-row">
        <label className="finance-field"><span>Mulai <b>*</b></span><input required type="date" value={form.startsAt} onChange={event => setForm(current => ({ ...current, startsAt: event.target.value }))} /></label>
        <label className="finance-field"><span>Berakhir <b>*</b></span><input required type="date" value={form.endsAt} onChange={event => setForm(current => ({ ...current, endsAt: event.target.value }))} /></label>
      </div>
      <div className="finance-field-row">
        <label className="finance-field"><span>Jam mulai</span><input required type="time" value={form.startTime || '00:00'} onChange={event => setForm(current => ({ ...current, startTime: event.target.value }))} /></label>
        <label className="finance-field"><span>Jam selesai</span><input required type="time" value={form.endTime || '23:59'} onChange={event => setForm(current => ({ ...current, endTime: event.target.value }))} /></label>
      </div>
      <label className="admin-feature-check"><input type="checkbox" checked={form.memberOnly} onChange={event => setForm(current => ({ ...current, memberOnly: event.target.checked }))} /><span>Promo khusus member</span></label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="finance-submit" type="submit" disabled={saving}><Plus size={15} />{saving ? 'Menyimpan...' : form.id ? 'Simpan perubahan' : 'Tambah Promo'}</button>
      {form.id && <button className="admin-cancel-edit" type="button" onClick={() => setForm(emptyForm())}>Batal mengedit</button>}
    </form>
  )

  const listPanel = (
    <section className="finance-panel">
      <div className="finance-panel__heading"><div><h2>Daftar promo &amp; paket</h2><p>{promotions.length} promo tercatat</p></div></div>
      {notice && <p className="admin-feature-notice" role="status">{notice}</p>}
      <p className="admin-feature-note">Data promo tersimpan di dashboard, tetapi belum otomatis mengubah harga di kasir atau checkout.</p>
      {promotions.length ? <div className="admin-feature-list">
        {promotions.map(promotion => {
          const now = new Date()
          const startsAt = new Date(`${promotion.startsAt}T${promotion.startTime || '00:00'}`)
          const endsAt = new Date(`${promotion.endsAt}T${promotion.endTime || '23:59'}`)
          const status = !promotion.isActive ? 'Nonaktif'
            : now < startsAt ? 'Akan Datang'
              : now > endsAt ? 'Berakhir' : 'Aktif'
          const value = promotion.type === 'percentage' ? `${promotion.value}%` : formatPrice(promotion.value)
          return (
            <article className="admin-feature-card" key={promotion.id}>
              <div className="admin-feature-card__heading"><div><h3>{promotion.name}</h3><p>{promotion.code || 'Tanpa kode'} · {promotion.type === 'package' ? `Paket ${value}` : value}</p></div><span className={`admin-feature-status ${status === 'Aktif' ? 'is-active' : ''}`}>{status}</span></div>
              <small>{promotion.startsAt} {promotion.startTime || '00:00'} — {promotion.endsAt} {promotion.endTime || '23:59'}{promotion.memberOnly ? ' · Khusus member' : ''}</small>
              <div className="admin-feature-actions">
                <button className="admin-refresh" type="button" onClick={() => setForm({ ...promotion, value: String(promotion.value) })}><Pencil size={14} />Edit</button>
                <button className="admin-refresh" type="button" onClick={() => toggle(promotion)}>{promotion.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
                <button className="admin-refresh admin-feature-delete" type="button" onClick={() => remove(promotion)}><Trash2 size={14} />Hapus</button>
              </div>
            </article>
          )
        })}
      </div> : <div className="admin-empty"><DollarSign size={24} /><p>Belum ada promo atau paket.</p></div>}
    </section>
  )

  return (
    <div className="admin-feature-page">
      <FeatureHeading eyebrow="PENAWARAN KAFE" title="Promo & Paket" description="Buat paket bundling, diskon jam tertentu, atau promo khusus member." count={promotions.length} />
      <FeatureLayout form={formPanel} list={listPanel} />
    </div>
  )
}

function ActivityPage() {
  const { items: activities, error } = useFeatureList(getActivityLog)
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => activities.filter(item =>
    `${item.action} ${item.description}`.toLowerCase().includes(query.toLowerCase())), [activities, query])

  return (
    <div className="admin-feature-page">
      <FeatureHeading eyebrow="AUDIT DASHBOARD" title="Log Aktivitas" description="Pantau perubahan penting pada pesanan, katalog, stok, keuangan, dan operasional." count={activities.length} />
      <section className="finance-panel admin-feature-activity">
        <label className="admin-search admin-feature-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari aktivitas..." /></label>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {filtered.length ? <div className="admin-feature-list">{filtered.map(activity => (
          <article className="admin-feature-card admin-feature-card--activity" key={activity.id}>
            <span className="admin-feature-activity__icon"><Clock3 size={16} /></span>
            <div><h3>{activity.action}</h3><p>{activity.description}</p><small>{formatDateTime(activity.createdAt)}</small></div>
          </article>
        ))}</div> : <div className="admin-empty"><Clock3 size={24} /><p>{activities.length ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas tercatat.'}</p></div>}
      </section>
    </div>
  )
}

function SettingsPage() {
  const [form, setForm] = useState({
    cafeName: 'ChezNous', address: '', phone: '', taxPercent: 0, serviceChargePercent: 0,
    paymentMethods: { cash: true, qris: true, transfer: true },
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getAdminSettings().then(setForm).catch(loadError => setError(loadError.message || 'Pengaturan gagal dimuat.'))
  }, [])

  const submit = async event => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      setForm(await saveAdminSettings(form))
      setNotice('Pengaturan berhasil disimpan.')
    } catch (saveError) {
      setError(saveError.message || 'Pengaturan gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const paymentOptions = [
    { id: 'cash', label: 'Bayar di tempat' },
    { id: 'qris', label: 'QRIS' },
    { id: 'transfer', label: 'Transfer bank (checkout website)' },
  ]

  return (
    <div className="admin-feature-page">
      <FeatureHeading eyebrow="KONFIGURASI KAFE" title="Pengaturan" description="Kelola profil kafe, tarif, metode pembayaran, dan informasi akses." />
      <form className="finance-panel admin-feature-settings" onSubmit={submit}>
        <div className="finance-panel__heading"><div><h2><Settings size={15} />Profil &amp; transaksi</h2><p>Perubahan tersimpan setelah tombol simpan ditekan.</p></div></div>
        <div className="admin-feature-settings__grid">
          <label className="finance-field"><span>Nama kafe <b>*</b></span><input required maxLength="100" value={form.cafeName} onChange={event => setForm(current => ({ ...current, cafeName: event.target.value }))} /></label>
          <label className="finance-field"><span>No. telepon</span><input maxLength="30" value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value }))} /></label>
          <label className="finance-field admin-feature-settings__wide"><span>Alamat</span><input maxLength="200" value={form.address} onChange={event => setForm(current => ({ ...current, address: event.target.value }))} /></label>
          <label className="finance-field"><span>Pajak (%)</span><input type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={event => setForm(current => ({ ...current, taxPercent: event.target.value }))} /></label>
          <label className="finance-field"><span>Service charge (%)</span><input type="number" min="0" max="100" step="0.01" value={form.serviceChargePercent} onChange={event => setForm(current => ({ ...current, serviceChargePercent: event.target.value }))} /></label>
        </div>
        <fieldset className="admin-feature-settings__payments">
          <legend>Metode pembayaran aktif</legend>
          {paymentOptions.map(option => (
            <label key={option.id}><input type="checkbox" checked={form.paymentMethods[option.id]} onChange={event => setForm(current => ({ ...current, paymentMethods: { ...current.paymentMethods, [option.id]: event.target.checked } }))} /><span>{option.label}</span></label>
          ))}
        </fieldset>
        <p className="admin-feature-note">Pengaturan tarif dan metode tersimpan, tetapi belum diterapkan otomatis ke harga checkout atau metode pembayaran. Pengguna dan hak akses masih dikelola dengan satu akun admin.</p>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {notice && <p className="admin-feature-notice" role="status">{notice}</p>}
        <button className="finance-submit admin-feature-settings__save" type="submit" disabled={saving}><Check size={15} />{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</button>
      </form>
    </div>
  )
}

export default function AdminFeaturePage({ page }) {
  if (page === 'promotions') return <PromotionsPage />
  if (page === 'activity') return <ActivityPage />
  if (page === 'settings') return <SettingsPage />
  return null
}
