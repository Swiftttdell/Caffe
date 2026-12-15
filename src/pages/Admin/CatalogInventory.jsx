import { AlertTriangle, Eye, EyeOff, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import { formatPrice } from '../../data/menuData'
import { localDateValue, PAYMENT_METHODS } from './utils'

export function CatalogManagement({ kind, items, form, setForm, editingItemId, isSaving, error, onSubmit, onEdit, onToggle, onCancel }) {
  const isMenu = kind === 'menu'
  return (
    <>
      <div className="admin-heading">
        <div><span className="admin-eyebrow">{isMenu ? 'KATALOG PRODUK' : 'KOLEKSI BOARDGAME'}</span><h1>{isMenu ? 'Kelola Menu' : 'Kelola Boardgame'}</h1><p>Perubahan menu aktif juga tampil pada katalog website.</p></div>
        <div className="admin-count"><Package size={17} /><span><strong>{items.filter(item => item.isActive !== false).length}</strong> aktif</span></div>
      </div>
      <div className="admin-management-layout">
        <form className="finance-panel admin-management-form" onSubmit={onSubmit}>
          <div className="finance-panel__heading"><div><h2>{editingItemId ? 'Edit data' : `Tambah ${isMenu ? 'menu' : 'boardgame'}`}</h2><p>Isi informasi yang akan ditampilkan.</p></div></div>
          <label className="finance-field"><span>Nama <b>*</b></span><input maxLength="100" required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label>
          <label className="finance-field"><span>Kategori</span><select value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value }))}>
            {(isMenu ? [['food', 'Makanan'], ['non-coffee', 'Minuman non-kopi'], ['coffee', 'Kopi'], ['play', 'Paket main']] : [['Strategy', 'Strategy'], ['Family', 'Family'], ['Party', 'Party'], ['Cooperative', 'Cooperative'], ['Card Game', 'Card Game'], ['Classic', 'Classic'], ['Dexterity', 'Dexterity'], ['Social', 'Social']]).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          {isMenu ? (
            <>
              <label className="finance-field"><span>Harga (Rp) <b>*</b></span><input type="number" min="1" max="1000000000" step="1" required value={form.price} onChange={event => setForm(current => ({ ...current, price: event.target.value }))} /></label>
              <label className="finance-field"><span>Deskripsi</span><textarea maxLength="500" rows="3" value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} /></label>
              <label className="finance-field"><span>URL gambar <small>(opsional)</small></span><input maxLength="500" value={form.image} onChange={event => setForm(current => ({ ...current, image: event.target.value }))} placeholder="/images/menu.webp" /></label>
              <label className="finance-field"><span>Label promo <small>(opsional)</small></span><input maxLength="40" value={form.tag} onChange={event => setForm(current => ({ ...current, tag: event.target.value }))} placeholder="Best Seller" /></label>
            </>
          ) : (
            <>
              <label className="finance-field"><span>Jumlah pemain</span><input maxLength="30" required value={form.players} onChange={event => setForm(current => ({ ...current, players: event.target.value }))} placeholder="2–4" /></label>
              <label className="finance-field"><span>Durasi</span><input maxLength="30" required value={form.duration} onChange={event => setForm(current => ({ ...current, duration: event.target.value }))} placeholder="30 min" /></label>
              <label className="finance-field"><span>Tingkat kesulitan</span><select value={form.difficulty} onChange={event => setForm(current => ({ ...current, difficulty: event.target.value }))}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
            </>
          )}
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="finance-submit" type="submit" disabled={isSaving}><Package size={16} />{isSaving ? 'Menyimpan...' : editingItemId ? 'Simpan perubahan' : 'Tambah ke katalog'}</button>
          {editingItemId && <button className="admin-cancel-edit" type="button" onClick={onCancel}>Batal mengedit</button>}
        </form>
        <section className="finance-panel admin-catalog-list">
          <div className="finance-panel__heading"><div><h2>Daftar {isMenu ? 'menu' : 'boardgame'}</h2><p>{items.length} item terdaftar</p></div></div>
          {items.length ? <div className="admin-catalog-grid">{items.map(item => (
            <article className={`admin-catalog-item ${item.isActive === false ? 'is-inactive' : ''}`} key={item.id}>
              <div><strong>{item.name}</strong><span>{isMenu ? `${formatPrice(item.price)} · ${item.category}` : `${item.category} · ${item.players} pemain · ${item.duration}`}</span></div>
              <div className="admin-catalog-item__actions">
                <button type="button" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}><Pencil size={14} /></button>
                <button type="button" aria-label={`${item.isActive === false ? 'Aktifkan' : 'Nonaktifkan'} ${item.name}`} disabled={isSaving} onClick={() => onToggle(item)}>{item.isActive === false ? <Eye size={14} /> : <EyeOff size={14} />}</button>
              </div>
            </article>
          ))}</div> : <div className="admin-empty"><Package size={24} /><p>Katalog masih kosong.</p></div>}
        </section>
      </div>
    </>
  )
}

export function InventoryManagement({
  inventory, form, setForm, editingId, isSaving, error, onSubmit, onEdit, onDelete, onCancel,
  purchaseForm, setPurchaseForm, isPurchaseSaving, purchaseError, onPurchaseSubmit,
}) {
  const lowStock = inventory.filter(item => item.quantity <= item.minimum).length
  return (
    <>
      <div className="admin-heading">
        <div><span className="admin-eyebrow">PENGELOLAAN PERSEDIAAN</span><h1>Stok &amp; Inventaris</h1><p>Catat persediaan dan tandai stok yang perlu segera diisi ulang.</p></div>
        <div className={`admin-count ${lowStock ? 'admin-count--warning' : ''}`}><AlertTriangle size={17} /><span><strong>{lowStock}</strong> stok menipis</span></div>
      </div>
      <div className="admin-management-layout">
        <form className="finance-panel admin-management-form" onSubmit={onSubmit}>
          <div className="finance-panel__heading"><div><h2>{editingId ? 'Perbarui stok' : 'Tambah inventaris'}</h2><p>Jumlah dan ambang minimum menggunakan satuan yang sama.</p></div></div>
          <label className="finance-field"><span>Nama barang <b>*</b></span><input maxLength="100" required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label>
          <label className="finance-field"><span>Satuan <b>*</b></span><input maxLength="20" required value={form.unit} onChange={event => setForm(current => ({ ...current, unit: event.target.value }))} placeholder="kg, pcs, botol" /></label>
          <label className="finance-field"><span>Stok saat ini <b>*</b></span><input type="number" min="0" max="1000000" step="0.01" required value={form.quantity} onChange={event => setForm(current => ({ ...current, quantity: event.target.value }))} /></label>
          <label className="finance-field"><span>Peringatan jika stok ≤ <b>*</b></span><input type="number" min="0" max="1000000" step="0.01" required value={form.minimum} onChange={event => setForm(current => ({ ...current, minimum: event.target.value }))} /></label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="finance-submit" type="submit" disabled={isSaving}><Plus size={16} />{isSaving ? 'Menyimpan...' : editingId ? 'Simpan stok' : 'Tambah stok'}</button>
          {editingId && <button className="admin-cancel-edit" type="button" onClick={onCancel}>Batal mengedit</button>}
        </form>
        <section className="finance-panel admin-inventory-list">
          <div className="finance-panel__heading"><div><h2>Daftar stok</h2><p>{inventory.length} barang dipantau</p></div></div>
          {inventory.length ? <div className="admin-inventory-grid">{inventory.map(item => {
            const isLow = item.quantity <= item.minimum
            return <article className={`admin-inventory-item ${isLow ? 'is-low' : ''}`} key={item.id}>
              <span className="admin-inventory-item__icon"><Package size={17} /></span>
              <div className="admin-inventory-item__details"><strong>{item.name}</strong><span>Ambang minimum: {item.minimum} {item.unit}</span></div>
              <strong className="admin-inventory-item__quantity">{item.quantity} <small>{item.unit}</small>{isLow && <span>Stok rendah</span>}</strong>
              <div className="admin-catalog-item__actions">
                <button type="button" aria-label={`Edit stok ${item.name}`} onClick={() => onEdit(item)}><Pencil size={14} /></button>
                <button type="button" aria-label={`Hapus stok ${item.name}`} onClick={() => onDelete(item)}><Trash2 size={14} /></button>
              </div>
            </article>
          })}</div> : <div className="admin-empty"><Package size={24} /><p>Belum ada stok yang dicatat.</p></div>}
        </section>
      </div>
      <form className="finance-panel admin-purchase-form" onSubmit={onPurchaseSubmit}>
        <div className="finance-panel__heading"><div><h2>Catat pembelian stok</h2><p>Pembelian akan menambah jumlah stok sekaligus mencatat pengeluaran keuangan.</p></div></div>
        <div className="admin-purchase-form__fields">
          <label className="finance-field"><span>Barang <b>*</b></span><select required disabled={!inventory.length} value={purchaseForm.inventoryId} onChange={event => setPurchaseForm(current => ({ ...current, inventoryId: event.target.value }))}>
            <option value="">Pilih barang</option>{inventory.map(item => <option value={item.id} key={item.id}>{item.name} ({item.unit})</option>)}
          </select></label>
          <label className="finance-field"><span>Jumlah dibeli <b>*</b></span><input type="number" min="0.01" max="1000000" step="0.01" required value={purchaseForm.quantity} onChange={event => setPurchaseForm(current => ({ ...current, quantity: event.target.value }))} /></label>
          <label className="finance-field"><span>Harga per satuan (Rp) <b>*</b></span><input type="number" min="1" max="1000000000" step="1" required value={purchaseForm.unitCost} onChange={event => setPurchaseForm(current => ({ ...current, unitCost: event.target.value }))} /></label>
          <label className="finance-field"><span>Tanggal pembelian <b>*</b></span><input type="date" max={localDateValue()} required value={purchaseForm.date} onChange={event => setPurchaseForm(current => ({ ...current, date: event.target.value }))} /></label>
          <label className="finance-field"><span>Metode pembayaran <b>*</b></span><select value={purchaseForm.paymentMethod} onChange={event => setPurchaseForm(current => ({ ...current, paymentMethod: event.target.value }))}>{PAYMENT_METHODS.map(method => <option key={method}>{method}</option>)}</select></label>
          <label className="finance-field"><span>Referensi <small>(opsional)</small></span><input maxLength="80" value={purchaseForm.reference} onChange={event => setPurchaseForm(current => ({ ...current, reference: event.target.value }))} placeholder="No. nota / transaksi" /></label>
        </div>
        {purchaseError && <p className="admin-error" role="alert">{purchaseError}</p>}
        <button className="finance-submit" type="submit" disabled={isPurchaseSaving || !inventory.length}><Plus size={16} />{isPurchaseSaving ? 'Menyimpan...' : 'Simpan pembelian & pengeluaran'}</button>
      </form>
    </>
  )
}
