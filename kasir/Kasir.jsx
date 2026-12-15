import { useState } from 'react'
import {
  Banknote, CheckCircle2, CreditCard, Minus, Plus, QrCode, Search, ShoppingBag, Utensils, X,
} from 'lucide-react'
import { formatPrice } from '../src/data/menuData'
import './Kasir.css'

function newOrderId() {
  return `LKA-${Math.floor(Date.now() / 1000).toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Bayar di tempat', description: 'Bayar tunai langsung di kasir.', icon: Banknote },
  { id: 'qris', label: 'QRIS', description: 'Minta QRIS resmi kepada kasir.', icon: QrCode },
]

export default function Kasir({ menuItems, pendingOrderCount, isSaving, onCreateOrder, onViewOrders }) {
  const [activeCategory, setActiveCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState([])
  const [orderType, setOrderType] = useState('dine-in')
  const [customer, setCustomer] = useState({ name: '', table: '', phone: '', note: '' })
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [isPaymentOpen, setIsPaymentOpen] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const categories = [
    { id: 'all', label: 'Semua menu' },
    { id: 'coffee', label: 'Kopi' },
    { id: 'non-coffee', label: 'Non-kopi' },
    { id: 'food', label: 'Makanan' },
    { id: 'play', label: 'Paket main' },
  ]
  const visibleItems = menuItems.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory
    const matchesQuery = `${item.name} ${item.description || ''}`.toLowerCase().includes(query.toLowerCase())
    return item.isActive !== false && matchesCategory && matchesQuery
  })
  const itemCount = cart.reduce((total, item) => total + item.qty, 0)
  const cartTotal = cart.reduce((total, item) => total + item.price * item.qty, 0)

  const changeQuantity = (item, amount) => {
    setCart(current => {
      const existing = current.find(cartItem => cartItem.id === item.id)
      const nextQuantity = (existing?.qty || 0) + amount
      if (nextQuantity <= 0) return current.filter(cartItem => cartItem.id !== item.id)
      if (existing) return current.map(cartItem => cartItem.id === item.id ? { ...cartItem, qty: nextQuantity } : cartItem)
      return [...current, { ...item, qty: nextQuantity }]
    })
    setError('')
    setSuccess('')
  }

  const handleBeginPayment = event => {
    event.preventDefault()
    if (!cart.length) return
    setError('')
    setSuccess('')
    setIsPaymentOpen(true)
  }

  const handleConfirmPayment = async () => {
    setError('')
    try {
      const order = await onCreateOrder({
        id: newOrderId(),
        name: customer.name.trim(),
        table: orderType === 'takeaway' ? 'Take Away' : customer.table.trim(),
        phone: customer.phone.trim(),
        note: customer.note.trim(),
        paymentMethod,
        items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, qty: item.qty })),
        totalAmount: cartTotal,
      })
      setSuccess(`Pesanan ${order.id} berhasil dibuat dan menunggu konfirmasi pembayaran.`)
      setCart([])
      setCustomer({ name: '', table: '', phone: '', note: '' })
      setPaymentMethod('cash')
      setIsPaymentOpen(false)
    } catch (createError) {
      setError(createError.message || 'Pesanan gagal dibuat. Silakan coba lagi.')
    }
  }

  return (
    <div className="cashier-page">
      <div className="cashier-page__heading">
        <div><span className="admin-eyebrow">POINT OF SALE</span><h1>Kasir</h1><p>Pilih menu, atur jumlah, lalu buat pesanan pelanggan.</p></div>
        <button type="button" className="cashier-orders-link" onClick={onViewOrders}><ShoppingBag size={16} />Pesanan menunggu{pendingOrderCount > 0 && <span>{pendingOrderCount}</span>}</button>
      </div>
      <div className="cashier-pos-layout">
        <section className="cashier-menu">
          <div className="cashier-menu__toolbar">
            <label className="cashier-search"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari menu..." /></label>
            <span>{visibleItems.length} menu</span>
          </div>
          <div className="cashier-categories" aria-label="Kategori menu">
            {categories.map(category => (
              <button type="button" key={category.id} aria-pressed={activeCategory === category.id} className={activeCategory === category.id ? 'active' : ''} onClick={() => setActiveCategory(category.id)}>
                {category.label}
              </button>
            ))}
          </div>
          <div className="cashier-menu__section-heading"><h2>Menu ChezNous</h2><span>{activeCategory === 'all' ? 'Semua kategori' : categories.find(category => category.id === activeCategory)?.label}</span></div>
          {visibleItems.length ? (
            <div className="cashier-product-grid">
              {visibleItems.map(item => {
                const quantity = cart.find(cartItem => cartItem.id === item.id)?.qty || 0
                return (
                  <article className="cashier-product" key={item.id}>
                    <div className="cashier-product__image">{item.image ? <img src={item.image} alt="" /> : <Utensils size={23} />}</div>
                    <div className="cashier-product__content">
                      <div className="cashier-product__heading"><h3>{item.name}</h3><strong>{formatPrice(item.price)}</strong></div>
                      <p>{item.description || item.category}</p>
                      <div className="cashier-product__actions">
                        {quantity > 0 ? (
                          <div className="cashier-quantity">
                            <button type="button" aria-label={`Kurangi ${item.name}`} disabled={isSaving} onClick={() => changeQuantity(item, -1)}><Minus size={13} /></button>
                            <span>{quantity}</span>
                            <button type="button" aria-label={`Tambah ${item.name}`} disabled={isSaving} onClick={() => changeQuantity(item, 1)}><Plus size={13} /></button>
                          </div>
                        ) : <span className="cashier-product__hint">Siap dipesan</span>}
                        <button type="button" className="cashier-product__add" disabled={isSaving} onClick={() => changeQuantity(item, 1)}>{quantity ? 'Tambah lagi' : 'Tambah'}</button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : <div className="cashier-empty"><ShoppingBag size={22} /><p>Menu tidak ditemukan.</p></div>}
        </section>

        <form className="cashier-cart" onSubmit={handleBeginPayment}>
          <div className="cashier-cart__heading"><div><h2>Keranjang</h2><p>{itemCount} item dipilih</p></div>{cart.length > 0 && <button type="button" aria-label="Kosongkan keranjang" disabled={isSaving} onClick={() => setCart([])}><X size={16} /></button>}</div>
          <div className="cashier-order-type">
            <button type="button" disabled={isSaving} className={orderType === 'dine-in' ? 'active' : ''} aria-pressed={orderType === 'dine-in'} onClick={() => setOrderType('dine-in')}>Makan di tempat</button>
            <button type="button" disabled={isSaving} className={orderType === 'takeaway' ? 'active' : ''} aria-pressed={orderType === 'takeaway'} onClick={() => setOrderType('takeaway')}>Bawa pulang</button>
          </div>
          <div className="cashier-cart__items">
            {cart.length ? cart.map(item => (
              <div className="cashier-cart-item" key={item.id}>
                <div className="cashier-cart-item__image">{item.image ? <img src={item.image} alt="" /> : <Utensils size={18} />}</div>
                <div className="cashier-cart-item__info"><strong>{item.name}</strong><span>{formatPrice(item.price)} / item</span><div className="cashier-cart-item__quantity"><button type="button" aria-label={`Kurangi ${item.name}`} disabled={isSaving} onClick={() => changeQuantity(item, -1)}><Minus size={12} /></button><span>{item.qty}</span><button type="button" aria-label={`Tambah ${item.name}`} disabled={isSaving} onClick={() => changeQuantity(item, 1)}><Plus size={12} /></button></div></div>
                <strong className="cashier-cart-item__total">{formatPrice(item.price * item.qty)}</strong>
              </div>
            )) : <div className="cashier-cart__empty"><ShoppingBag size={22} /><p>Keranjang masih kosong</p><span>Pilih menu untuk mulai membuat pesanan.</span></div>}
          </div>
          <div className="cashier-cart__form">
            <label className="cashier-field"><span>Nama pelanggan <b>*</b></span><input maxLength="100" required disabled={isSaving} value={customer.name} onChange={event => setCustomer(current => ({ ...current, name: event.target.value }))} placeholder="Nama pelanggan" /></label>
            {orderType === 'dine-in' && <label className="cashier-field"><span>Nomor meja <b>*</b></span><input maxLength="30" required disabled={isSaving} value={customer.table} onChange={event => setCustomer(current => ({ ...current, table: event.target.value }))} placeholder="Contoh: 4" /></label>}
            <label className="cashier-field"><span>No. WhatsApp <small>(opsional)</small></span><input type="tel" maxLength="30" disabled={isSaving} value={customer.phone} onChange={event => setCustomer(current => ({ ...current, phone: event.target.value }))} placeholder="08xxxxxxxxxx" /></label>
            <label className="cashier-field"><span>Catatan <small>(opsional)</small></span><input maxLength="500" disabled={isSaving} value={customer.note} onChange={event => setCustomer(current => ({ ...current, note: event.target.value }))} placeholder="Catatan pesanan" /></label>
          </div>
          {error && !isPaymentOpen && <p className="admin-error" role="alert">{error}</p>}
          {success && <p className="cashier-success" role="status">{success}</p>}
          <div className="cashier-cart__summary"><span>Subtotal <small>{itemCount} item</small></span><strong>{formatPrice(cartTotal)}</strong></div>
          <button className="cashier-submit" type="submit" disabled={!cart.length || isSaving}><CreditCard size={16} />Pilih pembayaran<strong>{formatPrice(cartTotal)}</strong></button>
          <p className="cashier-cart__note">Periksa total dan pilih metode pembayaran sebelum membuat pesanan.</p>
        </form>
      </div>
      {isPaymentOpen && (
        <div className="cashier-payment-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !isSaving) setIsPaymentOpen(false) }}>
          <section className="cashier-payment-dialog" role="dialog" aria-modal="true" aria-labelledby="cashier-payment-title">
            <div className="cashier-payment-dialog__heading">
              <div><span className="admin-eyebrow">PEMBAYARAN</span><h2 id="cashier-payment-title">Pilih metode pembayaran</h2><p>{customer.name} · {orderType === 'takeaway' ? 'Take Away' : `Meja ${customer.table}`}</p></div>
              <button type="button" aria-label="Tutup pembayaran" disabled={isSaving} onClick={() => setIsPaymentOpen(false)}><X size={17} /></button>
            </div>
            <div className="cashier-payment-dialog__methods">
              {PAYMENT_METHODS.map(({ id, label, description, icon: Icon }) => (
                <button type="button" key={id} className={paymentMethod === id ? 'active' : ''} aria-pressed={paymentMethod === id} disabled={isSaving} onClick={() => { setPaymentMethod(id); setError('') }}>
                  <Icon size={19} /><span><strong>{label}</strong><small>{description}</small></span>
                  <i aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="cashier-payment-dialog__total"><span>Total pembayaran</span><strong>{formatPrice(cartTotal)}</strong></div>
            <p className="cashier-payment-dialog__notice">Pesanan akan menunggu verifikasi kasir/admin. Pembayaran baru dicatat lunas setelah diterima dan dikonfirmasi.</p>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <div className="cashier-payment-dialog__actions">
              <button type="button" className="cashier-payment-dialog__cancel" disabled={isSaving} onClick={() => setIsPaymentOpen(false)}>Kembali</button>
              <button type="button" className="cashier-submit" disabled={isSaving} onClick={handleConfirmPayment}>
                <CheckCircle2 size={16} />{isSaving ? 'Membuat pesanan...' : 'Konfirmasi pesanan'}<strong>{formatPrice(cartTotal)}</strong>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
