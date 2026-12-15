import { useEffect, useState } from 'react'
import { CalendarDays, Users, Clock, Dice6, CheckCircle2, MessageSquare } from 'lucide-react'
import { applyCatalogOverrides, BOARDGAMES } from '../data/menuData'
import { addBooking, getCatalogOverrides } from '../data/bookingStore'
import './Booking.css'

const TIME_SLOTS = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00']
const DURATIONS  = ['1 Jam', '2 Jam', '3 Jam', '4 Jam', 'All Day']
const ADMIN_WHATSAPP_NUMBER = '6285955231641'

function genBookingId() {
  return 'BKG-' + Math.random().toString(36).slice(2, 8).toUpperCase()
}

// Helper untuk menghitung jam selesai bermain
function calculateEndTime(startTime, durationStr) {
  if (!startTime) return ''
  if (durationStr === 'All Day') return 'Tutup Cafe (23:00)'

  const hoursToAdd = parseInt(durationStr, 10) || 0
  const [hourStr, minuteStr] = startTime.split(':')
  let hour = parseInt(hourStr, 10) + hoursToAdd

  if (hour >= 24) hour -= 24
  const formattedHour = hour.toString().padStart(2, '0')
  return `${formattedHour}:${minuteStr}`
}

function getLocalDateValue(date = new Date()) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().split('T')[0]
}

export default function Booking({ onSuccessChange }) {
  const [boardgames, setBoardgames] = useState(BOARDGAMES)
  const [step, setStep]   = useState(1)
  const [bookingId, setBookingId] = useState('')
  const [form, setForm]   = useState({
    name: '', phone: '', date: '', time: '', duration: '2 Jam',
    guests: 2, games: [], notes: ''
  })
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => () => onSuccessChange(false), [onSuccessChange])

  useEffect(() => {
    getCatalogOverrides()
      .then(({ games }) => setBoardgames(applyCatalogOverrides(BOARDGAMES, games)))
      .catch(error => console.error('Katalog boardgame tidak dapat diperbarui:', error))
  }, [])

  const handleChange = e => {
    const { name, value } = e.target
    setForm(f => ({ ...f, [name]: value }))
    setErrors(er => ({ ...er, [name]: '' }))
  }

  const toggleGame = id => {
    setForm(f => ({
      ...f,
      games: f.games.includes(id)
        ? f.games.filter(g => g !== id)
        : f.games.length < 3 ? [...f.games, id] : f.games
    }))
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim())  errs.name  = 'Nama wajib diisi'
    if (!form.phone.trim()) errs.phone = 'No. WhatsApp wajib diisi'
    if (!form.date)         errs.date  = 'Tanggal wajib dipilih'
    else if (form.date < getLocalDateValue()) errs.date = 'Tanggal booking tidak boleh sudah lewat'
    if (!form.time)         errs.time  = 'Waktu wajib dipilih'
    if (!Number.isInteger(Number(form.guests)) || Number(form.guests) < 1 || Number(form.guests) > 20) {
      errs.guests = 'Jumlah orang harus antara 1–20'
    }
    return errs
  }

  const selectedGames = boardgames.filter(g => form.games.includes(g.id))
  const today = getLocalDateValue()
  const endTime = calculateEndTime(form.time, form.duration)

  const sendWhatsAppNotification = (targetBookingId = bookingId) => {
    const gameListStr = selectedGames.length > 0 
      ? selectedGames.map(g => g.name).join(', ') 
      : 'Belum memilih game'

    // Penggunaan Unicode Escape Sequence agar emoji aman & tidak menjadi ''
    const waveHand = '\uD83D\uDC4B'
    const pin      = '\uD83D\uDCCD'
    const person   = '\uD83D\uDC64'
    const phone    = '\uD83D\uDCDE'
    const calendar = '\uD83D\uDCC5'
    const clock    = '\uD83D\uDD50'
    const timer    = '\u23F1\uFE0F'
    const people   = '\uD83D\uDC65'
    const dice     = '\uD83C\uDFB2'
    const memo     = '\uD83D\uDCDD'
    const pray     = '\uD83D\uDE4F'

    const message = `Halo Admin ChezNous! ${waveHand}\n\nSaya ingin mengirim detail booking meja:\n\n` +
      `${pin} *ID Booking:* ${targetBookingId}\n` +
      `${person} *Nama pelanggan:* ${form.name}\n` +
      `${phone} *No. WhatsApp pelanggan:* ${form.phone}\n` +
      `${calendar} *Tanggal:* ${form.date}\n` +
      `${clock} *Waktu Main:* ${form.time} - ${endTime} WIB\n` +
      `${timer} *Durasi:* ${form.duration}\n` +
      `${people} *Jumlah Orang:* ${form.guests} Orang\n` +
      `${dice} *Game:* ${gameListStr}\n` +
      (form.notes ? `${memo} *Catatan:* ${form.notes}\n` : '') +
      `\nMohon konfirmasi booking ini. ${pray}`

    const encodedMessage = encodeURIComponent(message)
    const waUrl = `https://api.whatsapp.com/send?phone=${ADMIN_WHATSAPP_NUMBER}&text=${encodedMessage}`
    
    window.open(waUrl, '_blank')
  }

  const handleSubmit = async e => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    const newBookingId = genBookingId()
    const record = {
      id: newBookingId,
      name: form.name.trim(),
      phone: form.phone.trim(),
      date: form.date,
      time: form.time,
      duration: form.duration,
      guests: Number(form.guests),
      games: selectedGames.map(game => game.name),
      notes: form.notes.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
    }

    setIsSaving(true)
    try {
      await addBooking(record)
      setSaveError('')
      setBookingId(newBookingId)
    } catch (error) {
      setSaveError('Booking belum tersimpan di browser ini. Coba lagi.')
      console.error('Gagal menyimpan booking:', error)
      return
    } finally {
      setIsSaving(false)
    }

    setStep(2)
    onSuccessChange(true)
  }

  return (
    <div className="booking-page">
      {step === 1 && (
        <div className="booking-header">
          <div className="booking-header__bg" />
          <div className="container booking-header__content">
            <span className="section-label"><CalendarDays size={12} />Reservasi</span>
            <h1>Booking <span className="gradient-text">Meja &amp; Game</span></h1>
            <p>Reservasi meja dan pilih boardgame favoritmu agar sudah siap saat kamu tiba!</p>
          </div>
        </div>
      )}

      <div className="container booking-body">
        {step === 1 && (
          <div className="booking-layout">
            {/* Form */}
            <form className="booking-form glass-card" onSubmit={handleSubmit} noValidate>
              <h3>Detail Reservasi</h3>
              {saveError && <p className="bk-error" role="alert">{saveError}</p>}

              {/* Name */}
              <div className="form-group">
                <label className="form-label" htmlFor="bk-name">Nama Lengkap *</label>
                <input id="bk-name" name="name" className={`form-input ${errors.name ? 'bk-input-error' : ''}`}
                  placeholder="Nama Anda" value={form.name} onChange={handleChange} />
                {errors.name && <span className="bk-error">{errors.name}</span>}
              </div>

              {/* Phone */}
              <div className="form-group">
                <label className="form-label" htmlFor="bk-phone">No. WhatsApp *</label>
                <input id="bk-phone" name="phone" type="tel" className={`form-input ${errors.phone ? 'bk-input-error' : ''}`}
                  placeholder="08xxxxxxxxxx" value={form.phone} onChange={handleChange} />
                {errors.phone && <span className="bk-error">{errors.phone}</span>}
              </div>

              <div className="booking-form-row">
                {/* Date */}
                <div className="form-group">
                  <label className="form-label" htmlFor="bk-date">Tanggal *</label>
                  <input id="bk-date" name="date" type="date" className={`form-input ${errors.date ? 'bk-input-error' : ''}`}
                    min={today} value={form.date} onChange={handleChange} />
                  {errors.date && <span className="bk-error">{errors.date}</span>}
                </div>

                {/* Guests */}
                <div className="form-group">
                  <label className="form-label" htmlFor="bk-guests">Jumlah Orang</label>
                  <input id="bk-guests" name="guests" type="number" className="form-input"
                    min={1} max={20} value={form.guests} onChange={handleChange} />
                  {errors.guests && <span className="bk-error">{errors.guests}</span>}
                </div>
              </div>

              {/* Time slots */}
              <div className="form-group">
                <label className="form-label">Jam Kedatangan *</label>
                <div className="time-slots">
                  {TIME_SLOTS.map(t => (
                    <button key={t} type="button"
                      className={`time-slot ${form.time === t ? 'time-slot--active' : ''}`}
                      onClick={() => { setForm(f => ({ ...f, time: t })); setErrors(er => ({ ...er, time: '' })) }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                {errors.time && <span className="bk-error">{errors.time}</span>}
              </div>

              {/* Duration */}
              <div className="form-group">
                <label className="form-label">Durasi Bermain</label>
                <div className="duration-btns">
                  {DURATIONS.map(d => (
                    <button key={d} type="button"
                      className={`duration-btn ${form.duration === d ? 'duration-btn--active' : ''}`}
                      onClick={() => setForm(f => ({ ...f, duration: d }))}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Preview */}
              {form.time && (
                <div className="booking-time-preview" style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', fontSize: '0.85rem', color: 'var(--clr-primary)' }}>
                  <Clock size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  Estimasi Selesai: <strong>{form.time} - {endTime} WIB</strong> ({form.duration})
                </div>
              )}

              {/* Notes */}
              <div className="form-group">
                <label className="form-label" htmlFor="bk-notes">Catatan Tambahan</label>
                <textarea id="bk-notes" name="notes" className="form-input" rows={3}
                  maxLength={500}
                  placeholder="Contoh: ada anak kecil, butuh kursi tambahan, sewa khusus..."
                  value={form.notes} onChange={handleChange} />
              </div>

              <button id="booking-submit-btn" type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={isSaving}>
                <CalendarDays size={18} /> {isSaving ? 'Menyimpan Booking...' : 'Konfirmasi Booking'}
              </button>
            </form>

            {/* Game selection sidebar */}
            <aside className="booking-games">
              <div className="booking-games__header glass-card">
                <h3><Dice6 size={18} /> Pilih Game (maks. 3)</h3>
                <p>Pilih boardgame yang ingin disiapkan untuk kamu. Bisa ganti saat di tempat!</p>
                <div className="booking-games__selected-count">
                  {form.games.length}/3 game dipilih
                </div>
              </div>
              <div className="booking-games__list">
                {boardgames.map(g => {
                  const sel = form.games.includes(g.id)
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`booking-game-item ${sel ? 'booking-game-item--selected' : ''}`}
                      onClick={() => toggleGame(g.id)}
                      disabled={!sel && form.games.length >= 3}
                    >
                      <span className="booking-game-icon">
                        {g.category === 'Strategy' ? '♟️' : g.category === 'Party' ? '🎉' :
                         g.category === 'Family'   ? '👨‍👩‍👧' : g.category === 'Cooperative' ? '🤝' :
                         g.category === 'Card Game'? '🃏' : g.category === 'Social' ? '👥' : '🎲'}
                      </span>
                      <div className="booking-game-info">
                        <p className="booking-game-name">{g.name}</p>
                        <p className="booking-game-meta">{g.players} · {g.duration}</p>
                      </div>
                      {sel && <CheckCircle2 size={18} color="var(--clr-primary)" />}
                    </button>
                  )
                })}
              </div>
            </aside>
          </div>
        )}

        {/* ── SUCCESS ── */}
        {step === 2 && (
          <div className="booking-success">
            <div className="booking-success-icon">🎉</div>
            <h2>Booking <span className="gradient-text">Berhasil!</span></h2>
            <p>Kami sudah menerima reservasimu. Tim ChezNous akan konfirmasi via WhatsApp sesegera mungkin.</p>

            <div className="booking-id-card glass-card">
              <p className="booking-id-label">Booking ID</p>
              <p className="booking-id-num">{bookingId}</p>
            </div>

            <div className="booking-detail-card glass-card">
              <div className="booking-detail-row"><span>👤 Nama</span><strong>{form.name}</strong></div>
              <div className="booking-detail-row"><span>📅 Tanggal</span><strong>{form.date}</strong></div>
              <div className="booking-detail-row"><span>🕐 Jam Main</span><strong>{form.time} - {endTime} WIB</strong></div>
              <div className="booking-detail-row"><span>⏱️ Durasi</span><strong>{form.duration}</strong></div>
              <div className="booking-detail-row"><span>👥 Orang</span><strong>{form.guests} orang</strong></div>
              {selectedGames.length > 0 && (
                <div className="booking-detail-row">
                  <span>🎲 Game</span>
                  <strong>{selectedGames.map(g => g.name).join(', ')}</strong>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button 
                className="btn btn-primary btn-lg" 
                onClick={() => sendWhatsAppNotification()}
                style={{ backgroundColor: '#25D366', borderColor: '#25D366', color: '#fff' }}
              >
                <MessageSquare size={18} /> Kirim Booking ke WhatsApp Admin
              </button>
              
              <button className="btn btn-secondary btn-lg" onClick={() => { onSuccessChange(false); setStep(1); setForm({ name:'', phone:'', date:'', time:'', duration:'2 Jam', guests:2, games:[], notes:'' }) }}>
                Buat Booking Baru
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}