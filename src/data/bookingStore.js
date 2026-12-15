export const BOOKING_STATUSES = [
  { id: 'new', label: 'Booking masuk', action: 'Konfirmasi booking' },
  { id: 'confirmed', label: 'Dikonfirmasi', action: 'Catat kedatangan' },
  { id: 'arrived', label: 'Sudah check-in', action: 'Mulai pelayanan' },
  { id: 'serving', label: 'Sedang dilayani', action: 'Selesaikan pelayanan' },
  { id: 'completed', label: 'Selesai', action: null },
]

const STORAGE_KEY = 'cheznous-dashboard-data-v1'
const SESSION_KEY = 'cheznous-admin-session'
const EMPTY_STORE = {
  bookings: [],
  orders: [],
  finance: [],
  menu: [],
  games: [],
  inventory: [],
  purchases: [],
  gameSessions: [],
  promotions: [],
  members: [],
  cashShifts: [],
  activities: [],
  settings: [],
}

function emptyStore() {
  return Object.fromEntries(Object.keys(EMPTY_STORE).map(key => [key, []]))
}

function readStore() {
  let saved
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    throw new Error('Penyimpanan browser tidak tersedia.')
  }
  if (!saved) return emptyStore()

  try {
    const parsed = JSON.parse(saved)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Format data bukan objek.')
    }
    const store = emptyStore()
    for (const key of Object.keys(EMPTY_STORE)) {
      if (parsed[key] === undefined) continue
      if (!Array.isArray(parsed[key])) throw new Error(`Format data ${key} tidak valid.`)
      store[key] = parsed[key]
    }
    return store
  } catch {
    throw new Error('Data lokal dashboard rusak dan tidak dapat dibaca.')
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    throw new Error('Data gagal disimpan. Periksa ruang penyimpanan browser.')
  }
}

function updateStore(mutation) {
  const store = readStore()
  const result = mutation(store)
  writeStore(store)
  return result
}

function createId() {
  return globalThis.crypto?.randomUUID?.()
    || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
      const random = Math.floor(Math.random() * 16)
      return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16)
    })
}

function addActivity(store, action, description) {
  store.activities.unshift({
    id: createId(),
    action,
    description,
    createdAt: new Date().toISOString(),
  })
  store.activities = store.activities.slice(0, 1000)
}

function localDateValue() {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export async function adminLogin(username, password) {
  const configuredUsername = import.meta.env.VITE_ADMIN_USERNAME
  const configuredPassword = import.meta.env.VITE_ADMIN_PASSWORD
  if (!configuredUsername || !configuredPassword) {
    throw new Error('Atur VITE_ADMIN_USERNAME dan VITE_ADMIN_PASSWORD di file .env.')
  }
  if (username !== configuredUsername || password !== configuredPassword) {
    throw new Error('Username atau password admin salah.')
  }
  try {
    sessionStorage.setItem(SESSION_KEY, username)
  } catch {
    throw new Error('Sesi tidak dapat disimpan di browser.')
  }
  return { username }
}

export async function checkAdminSession() {
  let username
  try {
    username = sessionStorage.getItem(SESSION_KEY)
  } catch {
    throw new Error('Sesi admin tidak dapat diperiksa di browser.')
  }
  if (!username) {
    const error = new Error('Sesi admin tidak valid.')
    error.status = 401
    throw error
  }
  return { username }
}

export async function adminLogout() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    throw new Error('Sesi admin gagal ditutup di browser.')
  }
}

export async function addBooking(booking) {
  return updateStore(store => {
    if (store.bookings.some(saved => saved.id === booking.id)) {
      throw new Error('ID booking sudah digunakan. Muat ulang halaman lalu coba lagi.')
    }
    const record = {
      ...booking,
      name: booking.name.trim(),
      phone: booking.phone.trim(),
      notes: booking.notes.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
    }
    store.bookings.unshift(record)
    addActivity(store, 'Booking dibuat', `${record.name} · ${record.date}`)
    return record
  })
}

export async function createOrder(order) {
  return updateStore(store => {
    const existing = store.orders.find(saved => saved.id === order.id)
    if (existing) return existing
    const record = {
      ...order,
      name: order.name.trim(),
      table: order.table.trim(),
      email: (order.email || '').trim(),
      phone: (order.phone || '').trim(),
      note: (order.note || '').trim(),
      items: order.items.map(item => ({ ...item, name: item.name.trim() })),
      paymentStatus: 'pending',
      createdAt: new Date().toISOString(),
    }
    store.orders.unshift(record)
    addActivity(store, 'Pesanan dibuat', `${record.id} · ${record.name}`)
    return record
  })
}

export async function getOrders() {
  return readStore().orders
}

export async function updateOrder(order) {
  return updateStore(store => {
    const index = store.orders.findIndex(saved => saved.id === order.id)
    if (index < 0) throw new Error('Pesanan tidak ditemukan.')
    if (store.orders[index].paymentStatus !== 'pending') {
      throw new Error('Pesanan hanya dapat diedit sebelum pembayaran dikonfirmasi.')
    }
    if (store.finance.some(entry => entry.orderId === order.id)) {
      throw new Error('Pesanan sudah terhubung ke catatan keuangan dan tidak dapat diedit.')
    }
    if (typeof order.name !== 'string' || !order.name.trim() || order.name.length > 100
      || typeof order.table !== 'string' || !order.table.trim() || order.table.length > 30
      || typeof (order.phone || '') !== 'string' || (order.phone || '').length > 30
      || typeof (order.note || '') !== 'string' || (order.note || '').length > 500
      || !['cash', 'qris', 'transfer'].includes(order.paymentMethod)
      || !Array.isArray(order.items) || order.items.length === 0 || order.items.length > 50) {
      throw new Error('Data pesanan belum lengkap atau tidak valid.')
    }

    const items = order.items.map(item => {
      if (typeof item.id !== 'string' || !item.id || item.id.length > 80
        || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 100
        || !Number.isSafeInteger(item.price) || item.price <= 0
        || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 100) {
        throw new Error('Daftar item pesanan tidak valid.')
      }
      return { id: item.id, name: item.name.trim(), price: item.price, qty: item.qty }
    })
    const totalAmount = items.reduce((sum, item) => sum + item.price * item.qty, 0)
    if (!Number.isSafeInteger(totalAmount) || totalAmount <= 0 || totalAmount > 1_000_000_000) {
      throw new Error('Total pesanan melewati batas yang diizinkan.')
    }

    const saved = {
      ...store.orders[index],
      name: order.name.trim(),
      table: order.table.trim(),
      phone: (order.phone || '').trim(),
      note: (order.note || '').trim(),
      paymentMethod: order.paymentMethod,
      items,
      totalAmount,
      updatedAt: new Date().toISOString(),
    }
    store.orders[index] = saved
    addActivity(store, 'Pesanan diperbarui', `${saved.id} · ${saved.name}`)
    return saved
  })
}

export async function deleteOrder(id) {
  return updateStore(store => {
    const order = store.orders.find(saved => saved.id === id)
    if (!order) throw new Error('Pesanan tidak ditemukan.')
    if (order.paymentStatus !== 'pending') {
      throw new Error('Pesanan hanya dapat dihapus sebelum pembayaran dikonfirmasi.')
    }
    if (store.finance.some(entry => entry.orderId === id)) {
      throw new Error('Pesanan sudah terhubung ke catatan keuangan dan tidak dapat dihapus.')
    }
    store.orders = store.orders.filter(saved => saved.id !== id)
    addActivity(store, 'Pesanan dihapus', id)
    return { id }
  })
}

export async function markOrderPaid(id) {
  return updateStore(store => {
    const index = store.orders.findIndex(order => order.id === id)
    if (index < 0) throw new Error('Pesanan tidak ditemukan.')
    const existingOrder = store.orders[index]
    if (existingOrder.paymentStatus === 'paid') return existingOrder

    const paidAt = new Date().toISOString()
    const order = { ...existingOrder, paymentStatus: 'paid', paidAt }
    store.orders[index] = order
    if (!store.finance.some(entry => entry.orderId === id)) {
      const paymentLabels = { cash: 'Tunai', transfer: 'Transfer bank', qris: 'QRIS' }
      store.finance.unshift({
        id: createId(),
        type: 'income',
        category: 'Penjualan',
        description: `Pesanan ${id}`,
        amount: existingOrder.totalAmount,
        date: localDateValue(),
        paymentMethod: paymentLabels[existingOrder.paymentMethod] || 'Lainnya',
        reference: id,
        orderId: id,
        createdAt: paidAt,
      })
    }
    addActivity(store, 'Pembayaran dikonfirmasi', `${id} · ${existingOrder.paymentMethod}`)
    return order
  })
}

export async function getBookings() {
  return readStore().bookings
}

export async function updateBookingStatus(id, status) {
  return updateStore(store => {
    const index = store.bookings.findIndex(booking => booking.id === id)
    if (index < 0) throw new Error('Booking tidak ditemukan.')
    const currentIndex = BOOKING_STATUSES.findIndex(item => item.id === store.bookings[index].status)
    if (BOOKING_STATUSES[currentIndex + 1]?.id !== status) {
      throw new Error('Status booking harus dilanjutkan sesuai alur pelayanan.')
    }
    store.bookings[index] = { ...store.bookings[index], status }
    addActivity(store, 'Status booking diperbarui', `${store.bookings[index].name} · ${status}`)
    return store.bookings[index]
  })
}

export async function getFinanceEntries() {
  return readStore().finance
}

export async function addFinanceEntry(entry) {
  return updateStore(store => {
    const saved = {
      ...entry,
      id: createId(),
      description: entry.description.trim(),
      reference: entry.reference.trim(),
      createdAt: new Date().toISOString(),
    }
    store.finance.unshift(saved)
    addActivity(store, 'Transaksi keuangan dibuat', `${saved.type} · ${saved.description}`)
    return saved
  })
}

export async function deleteFinanceEntry(id) {
  return updateStore(store => {
    const nextEntries = store.finance.filter(entry => entry.id !== id)
    if (nextEntries.length === store.finance.length) throw new Error('Transaksi tidak ditemukan.')
    store.finance = nextEntries
    addActivity(store, 'Transaksi keuangan dihapus', id)
    return { id }
  })
}

export async function getCatalogOverrides() {
  const store = readStore()
  return { menu: store.menu, games: store.games }
}

export async function saveCatalogItem(kind, item) {
  if (kind !== 'menu' && kind !== 'games') throw new Error('Jenis katalog tidak valid.')
  return updateStore(store => {
    const index = store[kind].findIndex(saved => saved.id === item.id)
    const saved = { ...item }
    if (index < 0) store[kind].push(saved)
    else store[kind][index] = saved
    addActivity(store, index < 0 ? 'Item katalog dibuat' : 'Item katalog diperbarui', `${kind} · ${saved.name}`)
    return saved
  })
}

export async function getInventory() {
  return readStore().inventory
}

export async function addInventoryItem(item) {
  return updateStore(store => {
    const saved = { ...item, id: createId(), updatedAt: new Date().toISOString() }
    store.inventory.unshift(saved)
    addActivity(store, 'Stok ditambahkan', `${saved.name} · ${saved.quantity} ${saved.unit}`)
    return saved
  })
}

export async function addInventoryPurchase(purchase) {
  return updateStore(store => {
    const existing = store.purchases.find(saved => saved.id === purchase.id)
    if (existing) return existing
    const index = store.inventory.findIndex(item => item.id === purchase.inventoryId)
    if (index < 0) throw new Error('Barang stok tidak ditemukan.')

    const currentItem = store.inventory[index]
    const createdAt = new Date().toISOString()
    const totalAmount = purchase.quantity * purchase.unitCost
    const saved = {
      ...purchase,
      itemName: currentItem.name,
      unit: currentItem.unit,
      totalAmount,
      reference: purchase.reference.trim(),
      createdAt,
    }
    store.purchases.unshift(saved)
    store.inventory[index] = {
      ...currentItem,
      quantity: currentItem.quantity + purchase.quantity,
      updatedAt: createdAt,
    }
    store.finance.unshift({
      id: createId(),
      type: 'expense',
      category: 'Bahan baku',
      description: `Pembelian stok: ${currentItem.name}`,
      amount: totalAmount,
      date: purchase.date,
      paymentMethod: purchase.paymentMethod,
      reference: purchase.reference.trim() || saved.id,
      purchaseId: saved.id,
      createdAt,
    })
    addActivity(store, 'Pembelian stok dicatat', `${currentItem.name} · ${totalAmount}`)
    return saved
  })
}

export async function updateInventoryItem(item) {
  return updateStore(store => {
    const index = store.inventory.findIndex(saved => saved.id === item.id)
    if (index < 0) throw new Error('Data stok tidak ditemukan.')
    const saved = { ...store.inventory[index], ...item, updatedAt: new Date().toISOString() }
    store.inventory[index] = saved
    addActivity(store, 'Stok diperbarui', `${saved.name} · ${saved.quantity} ${saved.unit}`)
    return saved
  })
}

export async function deleteInventoryItem(id) {
  return updateStore(store => {
    const nextItems = store.inventory.filter(item => item.id !== id)
    if (nextItems.length === store.inventory.length) throw new Error('Data stok tidak ditemukan.')
    const deletedItem = store.inventory.find(item => item.id === id)
    store.inventory = nextItems
    addActivity(store, 'Stok dihapus', deletedItem.name)
    return { id }
  })
}

export async function getGameSessions() {
  return readStore().gameSessions
}

export async function startGameSession(input) {
  const table = typeof input.table === 'string' ? input.table.trim() : ''
  const game = typeof input.game === 'string' ? input.game.trim() : ''
  const durationMinutes = Number(input.durationMinutes)
  if (!table || table.length > 30 || !game || game.length > 100
    || !Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 720) {
    throw new Error('Meja, boardgame, dan durasi sesi harus valid.')
  }
  return updateStore(store => {
    if (store.gameSessions.some(session => session.table.toLowerCase() === table.toLowerCase() && session.status === 'active')) {
      throw new Error(`Meja ${table} masih memiliki sesi aktif.`)
    }
    const startedAt = new Date()
    const session = {
      id: createId(),
      table,
      game,
      durationMinutes,
      startedAt: startedAt.toISOString(),
      expectedEndAt: new Date(startedAt.getTime() + durationMinutes * 60_000).toISOString(),
      status: 'active',
      componentsChecked: false,
    }
    store.gameSessions.unshift(session)
    addActivity(store, 'Sesi boardgame dimulai', `Meja ${table} · ${game}`)
    return session
  })
}

export async function finishGameSession(id) {
  return updateStore(store => {
    const index = store.gameSessions.findIndex(session => session.id === id)
    if (index < 0) throw new Error('Sesi boardgame tidak ditemukan.')
    if (store.gameSessions[index].status !== 'active') throw new Error('Sesi ini sudah berakhir.')
    const session = { ...store.gameSessions[index], status: 'completed', endedAt: new Date().toISOString() }
    store.gameSessions[index] = session
    addActivity(store, 'Sesi boardgame berakhir', `Meja ${session.table} · ${session.game}`)
    return session
  })
}

export async function checkGameSessionComponents(id) {
  return updateStore(store => {
    const index = store.gameSessions.findIndex(session => session.id === id)
    if (index < 0) throw new Error('Sesi boardgame tidak ditemukan.')
    if (store.gameSessions[index].status !== 'completed') throw new Error('Akhiri sesi sebelum memeriksa komponennya.')
    const session = { ...store.gameSessions[index], componentsChecked: true, checkedAt: new Date().toISOString() }
    store.gameSessions[index] = session
    addActivity(store, 'Komponen boardgame diperiksa', `Meja ${session.table} · ${session.game}`)
    return session
  })
}

export async function getPromotions() {
  return readStore().promotions
}

export async function savePromotion(input) {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : ''
  const startsAt = input.startsAt
  const endsAt = input.endsAt
  const startTime = input.startTime || '00:00'
  const endTime = input.endTime || '23:59'
  const type = input.type
  const value = Number(input.value)
  const memberOnly = input.memberOnly === true
  const validDate = date => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
    const parsed = new Date(`${date}T00:00:00.000Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
  }
  const validTime = time => typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
  if (!name || name.length > 100 || code.length > 30
    || !['percentage', 'fixed', 'package'].includes(type)
    || !Number.isFinite(value) || value <= 0 || value > 1_000_000_000
    || (type === 'percentage' && value > 100)
    || !validDate(startsAt) || !validDate(endsAt) || startsAt > endsAt
    || !validTime(startTime) || !validTime(endTime)
    || (startsAt === endsAt && startTime > endTime)) {
    throw new Error('Periksa nama, jenis, nilai, dan periode promo.')
  }
  return updateStore(store => {
    const index = store.promotions.findIndex(promotion => promotion.id === input.id)
    const promotion = {
      id: input.id || createId(),
      name,
      code,
      type,
      value,
      startsAt,
      endsAt,
      startTime,
      endTime,
      memberOnly,
      isActive: input.isActive !== false,
      updatedAt: new Date().toISOString(),
    }
    if (index < 0) store.promotions.unshift(promotion)
    else store.promotions[index] = promotion
    addActivity(store, index < 0 ? 'Promo dibuat' : 'Promo diperbarui', promotion.name)
    return promotion
  })
}

export async function deletePromotion(id) {
  return updateStore(store => {
    const promotion = store.promotions.find(item => item.id === id)
    if (!promotion) throw new Error('Promo tidak ditemukan.')
    store.promotions = store.promotions.filter(item => item.id !== id)
    addActivity(store, 'Promo dihapus', promotion.name)
    return { id }
  })
}

export async function getMembers() {
  return readStore().members
}

export async function saveMember(input) {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const phone = typeof input.phone === 'string' ? input.phone.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''
  const favoriteGame = typeof input.favoriteGame === 'string' ? input.favoriteGame.trim() : ''
  const points = Number(input.points)
  const visits = Number(input.visits)
  if (!name || name.length > 100 || !phone || phone.length > 30
    || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    || favoriteGame.length > 100
    || !Number.isSafeInteger(points) || points < 0
    || !Number.isSafeInteger(visits) || visits < 0) {
    throw new Error('Periksa nama, kontak, poin, dan jumlah kunjungan pelanggan.')
  }
  return updateStore(store => {
    const duplicate = store.members.find(member => member.phone === phone && member.id !== input.id)
    if (duplicate) throw new Error('Nomor WhatsApp sudah terdaftar.')
    const index = store.members.findIndex(member => member.id === input.id)
    const member = {
      id: input.id || createId(),
      name,
      phone,
      email,
      favoriteGame,
      points,
      visits,
      updatedAt: new Date().toISOString(),
    }
    if (index < 0) store.members.unshift(member)
    else store.members[index] = member
    addActivity(store, index < 0 ? 'Pelanggan ditambahkan' : 'Data pelanggan diperbarui', member.name)
    return member
  })
}

export async function deleteMember(id) {
  return updateStore(store => {
    const member = store.members.find(item => item.id === id)
    if (!member) throw new Error('Pelanggan tidak ditemukan.')
    store.members = store.members.filter(item => item.id !== id)
    addActivity(store, 'Pelanggan dihapus', member.name)
    return { id }
  })
}

export async function getCashShifts() {
  return readStore().cashShifts
}

export async function startCashShift(input) {
  const operator = typeof input.operator === 'string' ? input.operator.trim() : ''
  const openingCash = Number(input.openingCash)
  if (!operator || !Number.isFinite(openingCash) || openingCash < 0 || openingCash > 1_000_000_000) {
    throw new Error('Nama kasir dan modal awal harus valid.')
  }
  return updateStore(store => {
    if (store.cashShifts.some(shift => shift.status === 'open')) throw new Error('Tutup shift yang sedang berjalan sebelum membuka shift baru.')
    const shift = {
      id: createId(),
      operator,
      openingCash,
      movements: [],
      status: 'open',
      startedAt: new Date().toISOString(),
    }
    store.cashShifts.unshift(shift)
    addActivity(store, 'Shift kasir dibuka', `${operator} · modal ${openingCash}`)
    return shift
  })
}

export async function addCashMovement(input) {
  const description = typeof input.description === 'string' ? input.description.trim() : ''
  const amount = Number(input.amount)
  if (!['in', 'out'].includes(input.type) || !description || description.length > 120
    || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
    throw new Error('Jenis, keterangan, dan nominal mutasi kas harus valid.')
  }
  return updateStore(store => {
    const index = store.cashShifts.findIndex(shift => shift.id === input.shiftId && shift.status === 'open')
    if (index < 0) throw new Error('Shift kasir aktif tidak ditemukan.')
    const movement = { id: createId(), type: input.type, description, amount, createdAt: new Date().toISOString() }
    const shift = { ...store.cashShifts[index], movements: [...store.cashShifts[index].movements, movement] }
    store.cashShifts[index] = shift
    addActivity(store, input.type === 'in' ? 'Kas masuk shift' : 'Kas keluar shift', `${description} · ${amount}`)
    return shift
  })
}

export async function closeCashShift(id, countedCash) {
  const counted = Number(countedCash)
  if (!Number.isFinite(counted) || counted < 0 || counted > 1_000_000_000) {
    throw new Error('Nominal kas hasil hitung harus valid.')
  }
  return updateStore(store => {
    const index = store.cashShifts.findIndex(shift => shift.id === id && shift.status === 'open')
    if (index < 0) throw new Error('Shift kasir aktif tidak ditemukan.')
    const shift = store.cashShifts[index]
    const startedAt = Date.parse(shift.startedAt)
    const now = new Date()
    const financeNet = store.finance
      .filter(entry => entry.paymentMethod === 'Tunai'
        && Date.parse(entry.createdAt || `${entry.date}T00:00:00`) >= startedAt)
      .reduce((sum, entry) => sum + (entry.type === 'income' ? entry.amount : -entry.amount), 0)
    const movementNet = shift.movements.reduce((sum, movement) => sum + (movement.type === 'in' ? movement.amount : -movement.amount), 0)
    const expectedCash = shift.openingCash + financeNet + movementNet
    const closedShift = {
      ...shift,
      status: 'closed',
      endedAt: now.toISOString(),
      expectedCash,
      countedCash: counted,
      difference: counted - expectedCash,
    }
    store.cashShifts[index] = closedShift
    addActivity(store, 'Shift kasir ditutup', `${shift.operator} · selisih ${closedShift.difference}`)
    return closedShift
  })
}

const DEFAULT_ADMIN_SETTINGS = {
  cafeName: 'ChezNous',
  address: '',
  phone: '',
  taxPercent: 0,
  serviceChargePercent: 0,
  paymentMethods: { cash: true, qris: true, transfer: true },
}

export async function getAdminSettings() {
  const settings = readStore().settings[0]
  return settings
    ? { ...DEFAULT_ADMIN_SETTINGS, ...settings, paymentMethods: { ...DEFAULT_ADMIN_SETTINGS.paymentMethods, ...settings.paymentMethods } }
    : { ...DEFAULT_ADMIN_SETTINGS, paymentMethods: { ...DEFAULT_ADMIN_SETTINGS.paymentMethods } }
}

export async function saveAdminSettings(input) {
  const cafeName = typeof input.cafeName === 'string' ? input.cafeName.trim() : ''
  const address = typeof input.address === 'string' ? input.address.trim() : ''
  const phone = typeof input.phone === 'string' ? input.phone.trim() : ''
  const taxPercent = Number(input.taxPercent)
  const serviceChargePercent = Number(input.serviceChargePercent)
  const paymentMethods = input.paymentMethods
  if (!cafeName || cafeName.length > 100 || address.length > 200 || phone.length > 30
    || !Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100
    || !Number.isFinite(serviceChargePercent) || serviceChargePercent < 0 || serviceChargePercent > 100
    || !paymentMethods || !['cash', 'qris', 'transfer'].every(method => typeof paymentMethods[method] === 'boolean')
    || !Object.values(paymentMethods).some(Boolean)) {
    throw new Error('Periksa profil kafe, tarif, dan metode pembayaran.')
  }
  return updateStore(store => {
    const settings = {
      cafeName,
      address,
      phone,
      taxPercent,
      serviceChargePercent,
      paymentMethods: { cash: paymentMethods.cash, qris: paymentMethods.qris, transfer: paymentMethods.transfer },
      updatedAt: new Date().toISOString(),
    }
    store.settings = [settings]
    addActivity(store, 'Pengaturan kafe diperbarui', cafeName)
    return settings
  })
}

export async function getActivityLog() {
  return readStore().activities
}
