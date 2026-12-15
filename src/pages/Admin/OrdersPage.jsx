import { useState } from 'react'
import { Check, Coffee, Pencil, Plus, Printer, RefreshCw, ShoppingBag, Trash2, X } from 'lucide-react'
import { formatPrice } from '../../data/menuData'

function orderPaymentLabel(method) {
  if (method === 'cash') return 'Tunai'
  if (method === 'transfer') return 'Transfer bank'
  if (method === 'qris') return 'QRIS'
  return 'Lainnya'
}

function OrderReceipt({ order, onClose }) {
  const paidDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(order.paidAt || order.createdAt))

  return (
    <div className="order-receipt-overlay">
      <section className="order-receipt" role="dialog" aria-modal="true" aria-labelledby="order-receipt-title">
        <div className="order-receipt__brand">
          <Coffee size={24} />
          <strong>ChezNous</strong>
          <span>BOARDGAME CAFE</span>
        </div>
        <h2 id="order-receipt-title">STRUK PEMBAYARAN</h2>
        <div className="order-receipt__rule" />
        <dl className="order-receipt__details">
          <div><dt>No. pesanan</dt><dd>{order.id}</dd></div>
          <div><dt>Tanggal</dt><dd>{paidDate}</dd></div>
          <div><dt>Pelanggan</dt><dd>{order.name}</dd></div>
          <div><dt>Meja</dt><dd>{order.table}</dd></div>
          <div><dt>Pembayaran</dt><dd>{orderPaymentLabel(order.paymentMethod)}</dd></div>
        </dl>
        <div className="order-receipt__rule" />
        <ul className="order-receipt__items">
          {order.items.map((item, index) => (
            <li key={`${item.id}-${index}`}>
              <span>{item.name}<small>{item.qty} × {formatPrice(item.price)}</small></span>
              <strong>{formatPrice(item.price * item.qty)}</strong>
            </li>
          ))}
        </ul>
        {order.note && <p className="order-receipt__note">Catatan: {order.note}</p>}
        <div className="order-receipt__rule" />
        <div className="order-receipt__total"><span>TOTAL DIBAYAR</span><strong>{formatPrice(order.totalAmount)}</strong></div>
        <p className="order-receipt__thanks">Terima kasih telah berkunjung!</p>
        <div className="order-receipt__actions">
          <button type="button" className="admin-order__confirm" onClick={() => window.print()}><Printer size={15} />Cetak struk</button>
          <button type="button" className="admin-refresh" onClick={onClose}>Tutup</button>
        </div>
      </section>
    </div>
  )
}

function OrderEditor({ order, menuItems, error, isSaving, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: order.name || '',
    table: order.table || '',
    phone: order.phone || '',
    note: order.note || '',
    paymentMethod: order.paymentMethod || 'cash',
    items: order.items.map(item => ({ ...item })),
  }))
  const [menuId, setMenuId] = useState('')
  const [formError, setFormError] = useState('')
  const availableItems = menuItems.filter(item => item.isActive !== false)
  const totalAmount = form.items.reduce((sum, item) => sum + item.price * item.qty, 0)

  const addItem = () => {
    const menuItem = availableItems.find(item => item.id === menuId)
    if (!menuItem) return
    const existingIndex = form.items.findIndex(item => item.id === menuItem.id)
    if (existingIndex < 0 && form.items.length >= 50) {
      setFormError('Pesanan maksimal berisi 50 jenis item.')
      return
    }
    setForm(current => {
      const index = current.items.findIndex(item => item.id === menuItem.id)
      if (index < 0) return { ...current, items: [...current.items, { ...menuItem, qty: 1 }] }
      return {
        ...current,
        items: current.items.map((item, itemIndex) => itemIndex === index
          ? { ...item, qty: Math.min(100, item.qty + 1) }
          : item),
      }
    })
    setFormError('')
    setMenuId('')
  }

  const changeQuantity = (index, amount) => {
    setForm(current => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index
        ? { ...item, qty: Math.max(1, Math.min(100, item.qty + amount)) }
        : item),
    }))
  }

  const removeItem = index => {
    setForm(current => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))
  }

  const submit = async event => {
    event.preventDefault()
    if (!form.items.length) {
      setFormError('Tambahkan setidaknya satu item ke pesanan.')
      return
    }
    setFormError('')
    await onSave({ ...form, id: order.id, totalAmount })
  }

  return (
    <div className="order-receipt-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <section className="order-edit" role="dialog" aria-modal="true" aria-labelledby="order-edit-title">
        <div className="finance-panel__heading">
          <div><h2 id="order-edit-title">Edit pesanan</h2><p>{order.id} · hanya pesanan belum lunas</p></div>
          <button type="button" className="admin-refresh" aria-label="Tutup edit pesanan" onClick={onClose}><X size={15} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="order-edit__fields">
            <label className="finance-field"><span>Nama pelanggan <b>*</b></span><input maxLength="100" required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label>
            <label className="finance-field"><span>Meja / jenis pesanan <b>*</b></span><input maxLength="30" required value={form.table} onChange={event => setForm(current => ({ ...current, table: event.target.value }))} /></label>
            <label className="finance-field"><span>No. WhatsApp</span><input maxLength="30" value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value }))} /></label>
            <label className="finance-field"><span>Metode pembayaran</span><select value={form.paymentMethod} onChange={event => setForm(current => ({ ...current, paymentMethod: event.target.value }))}><option value="cash">Tunai di kasir</option><option value="qris">QRIS</option><option value="transfer">Transfer</option></select></label>
          </div>
          <label className="finance-field order-edit__note"><span>Catatan</span><textarea maxLength="500" rows="2" value={form.note} onChange={event => setForm(current => ({ ...current, note: event.target.value }))} /></label>
          <div className="order-edit__section">
            <div className="finance-panel__heading"><div><h3>Item pesanan</h3><p>Harga item mengikuti harga saat pesanan dibuat.</p></div></div>
            <div className="order-edit__add-item">
              <select aria-label="Pilih menu" value={menuId} onChange={event => setMenuId(event.target.value)}>
                <option value="">Pilih menu untuk ditambahkan</option>
                {availableItems.map(item => <option value={item.id} key={item.id}>{item.name} · {formatPrice(item.price)}</option>)}
              </select>
              <button type="button" className="admin-refresh" disabled={!menuId} onClick={addItem}><Plus size={14} />Tambah</button>
            </div>
            {form.items.length ? <ul className="order-edit__items">
              {form.items.map((item, index) => (
                <li className="order-edit__item" key={`${item.id}-${index}`}>
                  <span>{item.name}<small>{formatPrice(item.price)} / item</small></span>
                  <div className="order-edit__quantity">
                    <button type="button" aria-label={`Kurangi ${item.name}`} disabled={item.qty <= 1} onClick={() => changeQuantity(index, -1)}>−</button>
                    <strong>{item.qty}</strong>
                    <button type="button" aria-label={`Tambah ${item.name}`} disabled={item.qty >= 100} onClick={() => changeQuantity(index, 1)}>+</button>
                    <button type="button" className="order-edit__remove" aria-label={`Hapus ${item.name}`} onClick={() => removeItem(index)}><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul> : <p className="order-edit__empty">Belum ada item di pesanan.</p>}
            <div className="order-edit__total"><span>Total pesanan</span><strong>{formatPrice(totalAmount)}</strong></div>
          </div>
          {(formError || error) && <p className="admin-error" role="alert">{formError || error}</p>}
          <div className="order-edit__actions">
            <button type="button" className="admin-refresh" disabled={isSaving} onClick={onClose}>Batal</button>
            <button type="submit" className="admin-order__confirm" disabled={isSaving}>{isSaving ? 'Menyimpan...' : 'Simpan perubahan'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function OrdersPage({ orders, menuItems, error, isLoading, updatingId, onRefresh, onMarkPaid, onUpdateOrder, onDeleteOrder }) {
  const [receiptOrder, setReceiptOrder] = useState(null)
  const [editingOrder, setEditingOrder] = useState(null)
  const pendingCount = orders.filter(order => order.paymentStatus === 'pending').length
  const handleMarkPaid = async order => {
    const paidOrder = await onMarkPaid(order)
    if (paidOrder) setReceiptOrder(paidOrder)
  }
  const handleDeleteOrder = order => {
    if (!window.confirm(`Hapus pesanan ${order.id}? Pesanan yang belum lunas akan dihapus permanen.`)) return
    onDeleteOrder(order)
  }

  return (
    <>
      <div className="admin-heading">
        <div><span className="admin-eyebrow">PENJUALAN</span><h1>Pesanan</h1><p>Kelola pesanan dan konfirmasi pembayaran setelah dana diterima. Pesanan hanya dapat diedit atau dihapus sebelum lunas.</p></div>
        <div className="admin-heading-actions">
          <div className="admin-count"><ShoppingBag size={17} /><span><strong>{pendingCount}</strong> menunggu pembayaran</span></div>
          <button type="button" className="admin-refresh" disabled={isLoading} onClick={onRefresh}><RefreshCw size={15} />{isLoading ? 'Memuat...' : 'Muat ulang'}</button>
        </div>
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {orders.length ? <div className="admin-record-list admin-order-list">
        {orders.map(order => {
          const isUpdating = updatingId === `payment:${order.id}`
          const isEditing = updatingId === `order-edit:${order.id}`
          const isDeleting = updatingId === `order-delete:${order.id}`
          return (
            <article className="admin-order" key={order.id}>
              <div className="admin-order__heading">
                <div><h2>{order.name} · Meja {order.table}</h2><p>{order.id} · {new Date(order.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
                <span className={`admin-order__status ${order.paymentStatus === 'paid' ? 'is-paid' : ''}`}>{order.paymentStatus === 'paid' ? 'Lunas' : 'Menunggu pembayaran'}</span>
              </div>
              <div className="admin-order__details">
                <span>Metode: <strong>{order.paymentMethod === 'cash' ? 'Bayar di Kasir' : orderPaymentLabel(order.paymentMethod)}</strong></span>
                {order.email && <span>Email: <strong>{order.email}</strong></span>}
                {order.phone && <span>WhatsApp: <strong>{order.phone}</strong></span>}
              </div>
              <ul className="admin-order__items">
                {order.items.map((item, index) => <li key={`${item.id}-${index}`}><span>{item.name} × {item.qty}</span><strong>{formatPrice(item.price * item.qty)}</strong></li>)}
              </ul>
              {order.note && <p className="admin-record__note"><strong>Keterangan:</strong> {order.note}</p>}
              <div className="admin-order__total"><span>Total pesanan</span><strong>{formatPrice(order.totalAmount)}</strong></div>
              {order.paymentStatus === 'pending' && (
                <div className="admin-order__actions">
                  <button type="button" className="admin-refresh" disabled={isUpdating || isEditing || isDeleting} onClick={() => setEditingOrder(order)}><Pencil size={14} />Edit</button>
                  <button type="button" className="admin-refresh admin-order__delete" disabled={isUpdating || isEditing || isDeleting} onClick={() => handleDeleteOrder(order)}><Trash2 size={14} />{isDeleting ? 'Menghapus...' : 'Hapus'}</button>
                  <button type="button" className="admin-order__confirm" disabled={isUpdating || isEditing || isDeleting} onClick={() => handleMarkPaid(order)}>
                    <Check size={15} />{isUpdating ? 'Menyimpan...' : 'Konfirmasi pembayaran diterima'}
                  </button>
                </div>
              )}
              {order.paymentStatus === 'paid' && (
                <button type="button" className="admin-order__confirm" onClick={() => setReceiptOrder(order)}>
                  <Printer size={15} />Cetak ulang struk
                </button>
              )}
            </article>
          )
        })}
      </div> : !error && <div className="admin-empty"><ShoppingBag size={26} /><p>Belum ada pesanan pelanggan.</p></div>}
      {editingOrder && <OrderEditor
        key={editingOrder.id}
        order={editingOrder}
        menuItems={menuItems}
        error={error}
        isSaving={updatingId === `order-edit:${editingOrder.id}`}
        onClose={() => setEditingOrder(null)}
        onSave={async updatedOrder => {
          const saved = await onUpdateOrder(updatedOrder)
          if (saved) setEditingOrder(null)
        }}
      />}
      {receiptOrder && <OrderReceipt order={receiptOrder} onClose={() => setReceiptOrder(null)} />}
    </>
  )
}
