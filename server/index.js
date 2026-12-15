import { createServer } from 'node:http'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MENU_CATALOG } from '../src/data/menuCatalog.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST_DIR = path.join(ROOT, 'dist')
const DATA_FILE = path.resolve(process.env.BOOKING_DATA_FILE || path.join(ROOT, 'server', 'data', 'bookings.json'))
const FINANCE_FILE = path.resolve(process.env.FINANCE_DATA_FILE || path.join(ROOT, 'server', 'data', 'finance.json'))
const ORDERS_FILE = path.resolve(process.env.ORDERS_FILE || path.join(ROOT, 'server', 'data', 'orders.json'))
const PURCHASES_FILE = path.resolve(process.env.PURCHASES_FILE || path.join(ROOT, 'server', 'data', 'purchases.json'))
const MENU_OVERRIDES_FILE = path.resolve(process.env.MENU_OVERRIDES_FILE || path.join(ROOT, 'server', 'data', 'menu-overrides.json'))
const GAME_OVERRIDES_FILE = path.resolve(process.env.GAME_OVERRIDES_FILE || path.join(ROOT, 'server', 'data', 'game-overrides.json'))
const INVENTORY_FILE = path.resolve(process.env.INVENTORY_FILE || path.join(ROOT, 'server', 'data', 'inventory.json'))
const ADMIN_USERNAME = process.env.ADMIN_USERNAME
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD
const PORT = Number(process.env.PORT || 3001)
const APP_TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Jakarta'
const MAX_BODY_BYTES = 16 * 1024
const ADMIN_SESSION_TTL = 8 * 60 * 60 * 1000
const STATUS_FLOW = ['new', 'confirmed', 'arrived', 'serving', 'completed']
const DURATIONS = ['1 Jam', '2 Jam', '3 Jam', '4 Jam', 'All Day']
const FINANCE_TYPES = ['income', 'expense']
const FINANCE_CATEGORIES = {
  income: ['Penjualan', 'Booking & sewa', 'Lainnya'],
  expense: ['Bahan baku', 'Operasional', 'Gaji', 'Sewa & utilitas', 'Perawatan', 'Lainnya'],
}
const PAYMENT_METHODS = ['Tunai', 'QRIS', 'Transfer bank', 'Kartu debit', 'Lainnya']
const ORDER_PAYMENT_METHODS = {
  cash: 'Tunai',
  transfer: 'Transfer bank',
  qris: 'QRIS',
}
const MENU_CATEGORIES = ['food', 'non-coffee', 'coffee', 'play']
const GAME_CATEGORIES = ['Strategy', 'Family', 'Party', 'Cooperative', 'Card Game', 'Classic', 'Dexterity', 'Social']
const sessions = new Map()
const loginAttempts = new Map()
let transactionQueue = Promise.resolve()
const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

if (!ADMIN_USERNAME || ADMIN_USERNAME.length < 3 || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12
  || ADMIN_PASSWORD === 'GANTI_DENGAN_PASSWORD_UNIK_MINIMAL_12_KARAKTER') {
  throw new Error('Set ADMIN_USERNAME and a unique ADMIN_PASSWORD of at least 12 characters.')
}

function jsonResponse(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(value))
}

async function readBookings() {
  try {
    const data = await readFile(DATA_FILE, 'utf8')
    const bookings = JSON.parse(data)
    if (!Array.isArray(bookings)) throw new Error('Booking data must be an array.')
    return bookings
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

const mutationQueues = new Map()
function updateJsonFile(file, mutation) {
  const queue = mutationQueues.get(file) || Promise.resolve()
  const update = queue.then(async () => {
    let records
    try {
      records = JSON.parse(await readFile(file, 'utf8'))
      if (!Array.isArray(records)) throw new Error(`Data file harus berisi array: ${file}`)
    } catch (error) {
      if (error.code === 'ENOENT') records = []
      else throw error
    }

    const { nextRecords, result } = mutation(records)
    await mkdir(path.dirname(file), { recursive: true })
    const temporaryFile = `${file}.tmp`
    await writeFile(temporaryFile, JSON.stringify(nextRecords, null, 2), { mode: 0o600 })
    await rename(temporaryFile, file)
    return result
  })
  mutationQueues.set(file, update.catch(() => {}))
  return update
}

function updateBookings(mutation) {
  return updateJsonFile(DATA_FILE, bookings => {
    const result = mutation(bookings)
    return { nextRecords: result.nextBookings, result: result.result }
  })
}

async function readRecords(file) {
  try {
    const records = JSON.parse(await readFile(file, 'utf8'))
    if (!Array.isArray(records)) throw new Error(`Data file harus berisi array: ${file}`)
    return records
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

function runTransaction(mutation) {
  const result = transactionQueue.then(mutation)
  transactionQueue = result.catch(() => {})
  return result
}

async function writeRecords(files) {
  const temporaryFiles = []
  const backupFiles = []
  const preserveBackups = new Set()
  let committedCount = 0
  try {
    for (const [file, records] of files) {
      await mkdir(path.dirname(file), { recursive: true })
      const temporaryFile = `${file}.${randomUUID()}.tmp`
      temporaryFiles.push(temporaryFile)
      await writeFile(temporaryFile, JSON.stringify(records, null, 2), { mode: 0o600 })
    }
    for (const [file] of files) {
      const backupFile = `${file}.${randomUUID()}.bak`
      try {
        await copyFile(file, backupFile)
        backupFiles.push({ file, backupFile })
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
        backupFiles.push({ file, backupFile: null })
      }
    }
    for (let index = 0; index < files.length; index += 1) {
      await rename(temporaryFiles[index], files[index][0])
      committedCount += 1
    }
  } catch (error) {
    const rollbackErrors = []
    for (let index = committedCount - 1; index >= 0; index -= 1) {
      const backup = backupFiles[index]
      try {
        if (backup.backupFile) await rename(backup.backupFile, backup.file)
        else await unlink(backup.file)
      } catch (rollbackError) {
        if (rollbackError.code !== 'ENOENT' || backup.backupFile) {
          rollbackErrors.push(rollbackError)
          if (backup.backupFile) preserveBackups.add(backup.backupFile)
        }
      }
    }
    if (rollbackErrors.length) throw new AggregateError([error, ...rollbackErrors], 'Data transaction failed and could not be fully rolled back.')
    throw error
  } finally {
    await Promise.all([...temporaryFiles, ...backupFiles.map(backup => backup.backupFile).filter(Boolean).filter(file => !preserveBackups.has(file))].map(file => unlink(file).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })))
  }
}

async function readJsonBody(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Ukuran data terlalu besar.')
      error.status = 413
      throw error
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('Format data JSON tidak valid.')
    error.status = 400
    throw error
  }
}

function matchesCredential(expected, submitted) {
  if (typeof submitted !== 'string') return false
  const expectedBuffer = Buffer.from(expected)
  const submittedBuffer = Buffer.from(submitted)
  return expectedBuffer.length === submittedBuffer.length && timingSafeEqual(expectedBuffer, submittedBuffer)
}

function getCookie(request, name) {
  const cookies = request.headers.cookie?.split(';') || []
  const cookie = cookies.map(value => value.trim()).find(value => value.startsWith(`${name}=`))
  return cookie ? cookie.slice(name.length + 1) : ''
}

function getAdminSession(request) {
  const sessionId = getCookie(request, 'admin_session')
  const session = sessions.get(sessionId)
  if (!session) return null
  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId)
    return null
  }
  return { sessionId, ...session }
}

function isAdminRequest(request) {
  return Boolean(getAdminSession(request))
}

function setAdminCookie(response, sessionId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader('Set-Cookie', `admin_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${ADMIN_SESSION_TTL / 1000}${secure}`)
}

function clearAdminCookie(response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader('Set-Cookie', `admin_session=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`)
}

function isLoginRateLimited(address) {
  const attempt = loginAttempts.get(address)
  if (!attempt) return false
  if (attempt.resetAt <= Date.now()) {
    loginAttempts.delete(address)
    return false
  }
  return attempt.failures >= 5
}

function recordFailedLogin(address) {
  const current = loginAttempts.get(address)
  if (!current || current.resetAt <= Date.now()) {
    loginAttempts.set(address, { failures: 1, resetAt: Date.now() + 15 * 60 * 1000 })
    return
  }
  current.failures += 1
}

function currentAppDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function validateBooking(booking) {
  const parsedDate = typeof booking?.date === 'string' ? new Date(`${booking.date}T00:00:00.000Z`) : null
  const isValidDate = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === booking.date
  const today = currentAppDate()
  return booking
    && typeof booking.id === 'string' && /^BKG-[A-Z0-9]{6}$/.test(booking.id)
    && typeof booking.name === 'string' && booking.name.trim().length > 0 && booking.name.length <= 100
    && typeof booking.phone === 'string' && booking.phone.trim().length > 0 && booking.phone.length <= 30
    && isValidDate && booking.date >= today
    && typeof booking.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(booking.time)
    && DURATIONS.includes(booking.duration)
    && Number.isInteger(booking.guests) && booking.guests >= 1 && booking.guests <= 20
    && Array.isArray(booking.games) && booking.games.length <= 3
    && booking.games.every(game => typeof game === 'string' && game.length <= 80)
    && typeof booking.notes === 'string' && booking.notes.length <= 500
}

function validateFinanceEntry(entry) {
  const date = typeof entry?.date === 'string' ? new Date(`${entry.date}T00:00:00.000Z`) : null
  const validDate = date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === entry.date
  return entry
    && FINANCE_TYPES.includes(entry.type)
    && FINANCE_CATEGORIES[entry.type].includes(entry.category)
    && typeof entry.description === 'string' && entry.description.trim().length > 0 && entry.description.length <= 160
    && Number.isSafeInteger(entry.amount) && entry.amount > 0 && entry.amount <= 1_000_000_000
    && validDate && entry.date <= currentAppDate()
    && PAYMENT_METHODS.includes(entry.paymentMethod)
    && typeof entry.reference === 'string' && entry.reference.length <= 80
}

function validateOrder(order, catalog) {
  const validItems = Array.isArray(order?.items) && order.items.length > 0 && order.items.length <= 50
    && order.items.every(item => {
      const catalogItem = typeof item?.id === 'string' ? catalog.get(item.id) : null
      return typeof item?.id === 'string' && item.id.length <= 80
        && typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 100
        && Number.isSafeInteger(item.price) && item.price > 0
        && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 100
        && catalogItem?.name === item.name && catalogItem.price === item.price
    })
  const total = validItems ? order.items.reduce((sum, item) => sum + item.price * item.qty, 0) : 0
  return order
    && typeof order.id === 'string' && /^LKA-[A-Z0-9-]{6,32}$/.test(order.id)
    && typeof order.name === 'string' && order.name.trim().length > 0 && order.name.length <= 100
    && typeof order.table === 'string' && order.table.trim().length > 0 && order.table.length <= 30
    && typeof order.email === 'string' && order.email.trim().length > 0 && order.email.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email.trim())
    && typeof (order.phone || '') === 'string' && (order.phone || '').length <= 30
    && typeof (order.note || '') === 'string' && (order.note || '').length <= 500
    && Object.hasOwn(ORDER_PAYMENT_METHODS, order.paymentMethod)
    && validItems && Number.isSafeInteger(total) && total > 0 && total <= 1_000_000_000
    && order.totalAmount === total
}

function validateInventoryPurchase(purchase, inventory) {
  const item = inventory.find(record => record.id === purchase?.inventoryId)
  const purchaseDate = typeof purchase?.date === 'string' ? new Date(`${purchase.date}T00:00:00.000Z`) : null
  const validDate = purchaseDate && !Number.isNaN(purchaseDate.getTime())
    && purchaseDate.toISOString().slice(0, 10) === purchase.date
  return item
    && typeof purchase.id === 'string' && /^[a-f0-9-]{36}$/i.test(purchase.id)
    && Number.isFinite(purchase.quantity) && purchase.quantity > 0 && purchase.quantity <= 1_000_000
    && Number.isSafeInteger(purchase.unitCost) && purchase.unitCost > 0 && purchase.unitCost <= 1_000_000_000
    && Number.isSafeInteger(purchase.quantity * purchase.unitCost)
    && purchase.quantity * purchase.unitCost <= 1_000_000_000
    && validDate
    && purchase.date <= currentAppDate()
    && PAYMENT_METHODS.includes(purchase.paymentMethod)
    && typeof (purchase.reference || '') === 'string' && (purchase.reference || '').length <= 80
    ? item
    : null
}

async function handleApi(request, response, pathname) {
  if (pathname === '/api/admin/login' && request.method === 'POST') {
    const address = request.socket.remoteAddress || 'unknown'
    if (isLoginRateLimited(address)) {
      jsonResponse(response, 429, { error: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' })
      return
    }

    const credentials = await readJsonBody(request)
    if (!matchesCredential(ADMIN_USERNAME, credentials?.username)
      || !matchesCredential(ADMIN_PASSWORD, credentials?.password)) {
      recordFailedLogin(address)
      jsonResponse(response, 401, { error: 'Username atau password tidak sesuai.' })
      return
    }

    loginAttempts.delete(address)
    const sessionId = randomUUID()
    sessions.set(sessionId, { username: ADMIN_USERNAME, expiresAt: Date.now() + ADMIN_SESSION_TTL })
    setAdminCookie(response, sessionId)
    jsonResponse(response, 200, { username: ADMIN_USERNAME })
    return
  }

  if (pathname === '/api/admin/session' && request.method === 'GET') {
    const session = getAdminSession(request)
    if (!session) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    jsonResponse(response, 200, { username: session.username })
    return
  }

  if (pathname === '/api/admin/logout' && request.method === 'POST') {
    const session = getAdminSession(request)
    if (session) sessions.delete(session.sessionId)
    clearAdminCookie(response)
    jsonResponse(response, 200, { success: true })
    return
  }

  if (pathname === '/api/orders' && request.method === 'POST') {
    const input = await readJsonBody(request)
    const catalog = new Map(Object.entries(MENU_CATALOG))
    for (const override of await readRecords(MENU_OVERRIDES_FILE)) {
      if (override.isActive === false) catalog.delete(override.id)
      else catalog.set(override.id, { name: override.name, price: override.price })
    }
    if (!validateOrder(input, catalog)) {
      jsonResponse(response, 400, { error: 'Data pesanan belum valid atau harga menu sudah berubah. Muat ulang menu dan coba lagi.' })
      return
    }
    const result = await runTransaction(async () => {
      const orders = await readRecords(ORDERS_FILE)
      const existing = orders.find(order => order.id === input.id)
      if (existing) return existing
      const order = {
        id: input.id,
        name: input.name.trim(),
        table: input.table.trim(),
        email: (input.email || '').trim(),
        phone: (input.phone || '').trim(),
        note: (input.note || '').trim(),
        paymentMethod: input.paymentMethod,
        items: input.items.map(item => ({ id: item.id, name: item.name.trim(), price: item.price, qty: item.qty })),
        totalAmount: input.totalAmount,
        paymentStatus: 'pending',
        createdAt: new Date().toISOString(),
      }
      await writeRecords([[ORDERS_FILE, [order, ...orders]]])
      return order
    })
    jsonResponse(response, 201, result)
    return
  }

  if (pathname === '/api/admin/orders' && request.method === 'GET') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    jsonResponse(response, 200, await readRecords(ORDERS_FILE))
    return
  }

  const orderPaymentRoute = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/payment$/)
  if (orderPaymentRoute && request.method === 'PATCH') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const { status } = await readJsonBody(request)
    if (status !== 'paid') {
      jsonResponse(response, 400, { error: 'Status pembayaran tidak valid.' })
      return
    }
    const id = decodeURIComponent(orderPaymentRoute[1])
    const result = await runTransaction(async () => {
      const [orders, entries] = await Promise.all([readRecords(ORDERS_FILE), readRecords(FINANCE_FILE)])
      const index = orders.findIndex(order => order.id === id)
      if (index < 0) return { error: 404, message: 'Pesanan tidak ditemukan.' }
      if (orders[index].paymentStatus === 'paid') return { order: orders[index] }

      const order = { ...orders[index], paymentStatus: 'paid', paidAt: new Date().toISOString() }
      const financeEntry = entries.find(entry => entry.orderId === id) || {
        id: randomUUID(),
        type: 'income',
        category: 'Penjualan',
        description: `Pesanan ${id}`,
        amount: orders[index].totalAmount,
        date: currentAppDate(),
        paymentMethod: ORDER_PAYMENT_METHODS[orders[index].paymentMethod],
        reference: id,
        orderId: id,
        createdAt: new Date().toISOString(),
      }
      const nextOrders = [...orders]
      nextOrders[index] = order
      const nextEntries = entries.some(entry => entry.orderId === id) ? entries : [financeEntry, ...entries]
      await writeRecords([[ORDERS_FILE, nextOrders], [FINANCE_FILE, nextEntries]])
      return { order }
    })
    if (result.error) {
      jsonResponse(response, result.error, { error: result.message })
      return
    }
    jsonResponse(response, 200, result.order)
    return
  }

  if (pathname === '/api/catalog' && request.method === 'GET') {
    const [menu, games] = await Promise.all([
      readRecords(MENU_OVERRIDES_FILE),
      readRecords(GAME_OVERRIDES_FILE),
    ])
    jsonResponse(response, 200, { menu, games })
    return
  }

  if (pathname === '/api/admin/catalog' && request.method === 'GET') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const [menu, games] = await Promise.all([
      readRecords(MENU_OVERRIDES_FILE),
      readRecords(GAME_OVERRIDES_FILE),
    ])
    jsonResponse(response, 200, { menu, games })
    return
  }

  const catalogRoute = pathname.match(/^\/api\/admin\/catalog\/(menu|games)\/([^/]+)$/)
  if (catalogRoute && request.method === 'PUT') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const [, kind, rawId] = catalogRoute
    const id = decodeURIComponent(rawId)
    const input = await readJsonBody(request)
    const validBase = input?.id === id && /^[a-z0-9-]{2,64}$/.test(id)
      && typeof input.name === 'string' && input.name.trim().length > 0 && input.name.length <= 100
      && typeof input.isActive === 'boolean'
    const validItem = kind === 'menu'
      ? validBase
        && MENU_CATEGORIES.includes(input.category)
        && Number.isSafeInteger(input.price) && input.price > 0 && input.price <= 1_000_000_000
        && typeof input.description === 'string' && input.description.length <= 500
        && typeof (input.image || '') === 'string' && (input.image || '').length <= 500
        && typeof (input.tag || '') === 'string' && (input.tag || '').length <= 40
      : validBase
        && GAME_CATEGORIES.includes(input.category)
        && ['Easy', 'Medium', 'Hard'].includes(input.difficulty)
        && typeof input.players === 'string' && input.players.trim().length > 0 && input.players.length <= 30
        && typeof input.duration === 'string' && input.duration.trim().length > 0 && input.duration.length <= 30
    if (!validItem) {
      jsonResponse(response, 400, { error: 'Data katalog belum lengkap atau tidak valid.' })
      return
    }

    const file = kind === 'menu' ? MENU_OVERRIDES_FILE : GAME_OVERRIDES_FILE
    const item = { ...input, id, name: input.name.trim(), updatedAt: new Date().toISOString() }
    const saved = await updateJsonFile(file, records => {
      const index = records.findIndex(record => record.id === id)
      const nextRecords = [...records]
      if (index < 0) nextRecords.unshift(item)
      else nextRecords[index] = item
      return { nextRecords, result: item }
    })
    jsonResponse(response, 200, saved)
    return
  }

  if (pathname === '/api/admin/inventory' && request.method === 'GET') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    jsonResponse(response, 200, await readRecords(INVENTORY_FILE))
    return
  }

  if (pathname === '/api/admin/inventory' && request.method === 'POST') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const input = await readJsonBody(request)
    if (typeof input?.name !== 'string' || !input.name.trim() || input.name.length > 100
      || typeof input.unit !== 'string' || !input.unit.trim() || input.unit.length > 20
      || !Number.isFinite(input.quantity) || input.quantity < 0 || input.quantity > 1_000_000
      || !Number.isFinite(input.minimum) || input.minimum < 0 || input.minimum > 1_000_000) {
      jsonResponse(response, 400, { error: 'Data stok belum lengkap atau tidak valid.' })
      return
    }
    const item = await runTransaction(async () => {
      const records = await readRecords(INVENTORY_FILE)
      const newItem = {
        id: randomUUID(),
        name: input.name.trim(),
        unit: input.unit.trim(),
        quantity: input.quantity,
        minimum: input.minimum,
        updatedAt: new Date().toISOString(),
      }
      await writeRecords([[INVENTORY_FILE, [newItem, ...records]]])
      return newItem
    })
    jsonResponse(response, 201, item)
    return
  }

  if (pathname === '/api/admin/inventory/purchases' && request.method === 'POST') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const input = await readJsonBody(request)
    const result = await runTransaction(async () => {
      const [purchases, records, entries] = await Promise.all([
        readRecords(PURCHASES_FILE), readRecords(INVENTORY_FILE), readRecords(FINANCE_FILE),
      ])
      const existingPurchase = purchases.find(purchase => purchase.id === input?.id)
      if (existingPurchase) return existingPurchase
      const inventoryItem = validateInventoryPurchase(input, records)
      if (!inventoryItem) return null
      const itemIndex = records.findIndex(item => item.id === input.inventoryId)
      const currentItem = records[itemIndex]
      const totalAmount = input.quantity * input.unitCost
      const purchase = {
        id: input.id,
        inventoryId: currentItem.id,
        itemName: currentItem.name,
        unit: currentItem.unit,
        quantity: input.quantity,
        unitCost: input.unitCost,
        totalAmount,
        date: input.date,
        paymentMethod: input.paymentMethod,
        reference: (input.reference || '').trim(),
        createdAt: new Date().toISOString(),
      }
      const nextRecords = [...records]
      nextRecords[itemIndex] = {
        ...currentItem,
        quantity: currentItem.quantity + input.quantity,
        updatedAt: purchase.createdAt,
      }
      const financeEntry = {
        id: randomUUID(),
        type: 'expense',
        category: 'Bahan baku',
        description: `Pembelian stok: ${currentItem.name}`,
        amount: totalAmount,
        date: input.date,
        paymentMethod: input.paymentMethod,
        reference: input.reference?.trim() || purchase.id,
        purchaseId: purchase.id,
        createdAt: purchase.createdAt,
      }
      await writeRecords([
        [PURCHASES_FILE, [purchase, ...purchases]],
        [INVENTORY_FILE, nextRecords],
        [FINANCE_FILE, [financeEntry, ...entries]],
      ])
      return purchase
    })
    if (!result) {
      jsonResponse(response, 400, { error: 'Data pembelian stok belum lengkap atau tidak valid.' })
      return
    }
    jsonResponse(response, 201, result)
    return
  }

  const inventoryRoute = pathname.match(/^\/api\/admin\/inventory\/([^/]+)$/)
  if (inventoryRoute && request.method === 'PATCH') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const id = decodeURIComponent(inventoryRoute[1])
    const input = await readJsonBody(request)
    if (typeof input?.name !== 'string' || !input.name.trim() || input.name.length > 100
      || typeof input.unit !== 'string' || !input.unit.trim() || input.unit.length > 20
      || !Number.isFinite(input.quantity) || input.quantity < 0 || input.quantity > 1_000_000
      || !Number.isFinite(input.minimum) || input.minimum < 0 || input.minimum > 1_000_000) {
      jsonResponse(response, 400, { error: 'Data stok belum lengkap atau tidak valid.' })
      return
    }
    const result = await runTransaction(async () => {
      const records = await readRecords(INVENTORY_FILE)
      const index = records.findIndex(record => record.id === id)
      if (index < 0) return null
      const item = { ...records[index], name: input.name.trim(), unit: input.unit.trim(), quantity: input.quantity, minimum: input.minimum, updatedAt: new Date().toISOString() }
      const nextRecords = [...records]
      nextRecords[index] = item
      await writeRecords([[INVENTORY_FILE, nextRecords]])
      return item
    })
    if (!result) {
      jsonResponse(response, 404, { error: 'Data stok tidak ditemukan.' })
      return
    }
    jsonResponse(response, 200, result)
    return
  }

  if (inventoryRoute && request.method === 'DELETE') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const id = decodeURIComponent(inventoryRoute[1])
    const result = await runTransaction(async () => {
      const records = await readRecords(INVENTORY_FILE)
      const nextRecords = records.filter(record => record.id !== id)
      if (nextRecords.length === records.length) return null
      await writeRecords([[INVENTORY_FILE, nextRecords]])
      return { id }
    })
    if (!result) {
      jsonResponse(response, 404, { error: 'Data stok tidak ditemukan.' })
      return
    }
    jsonResponse(response, 200, result)
    return
  }

  if (request.method === 'POST' && pathname === '/api/bookings') {
    const booking = await readJsonBody(request)
    if (!validateBooking(booking)) {
      jsonResponse(response, 400, { error: 'Data booking belum lengkap atau tidak valid.' })
      return
    }

    const result = await updateBookings(bookings => {
      if (bookings.some(saved => saved.id === booking.id)) return { nextBookings: bookings, result: null }
      const record = {
        id: booking.id,
        name: booking.name.trim(),
        phone: booking.phone.trim(),
        date: booking.date,
        time: booking.time,
        duration: booking.duration,
        guests: booking.guests,
        games: booking.games,
        notes: booking.notes.trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      }
      return { nextBookings: [record, ...bookings], result: record }
    })
    if (!result) {
      jsonResponse(response, 409, { error: 'ID booking sudah digunakan. Muat ulang halaman lalu coba lagi.' })
      return
    }
    jsonResponse(response, 201, result)
    return
  }

  if (pathname === '/api/bookings' && request.method === 'GET') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    jsonResponse(response, 200, await readBookings())
    return
  }

  const statusRoute = pathname.match(/^\/api\/bookings\/([^/]+)\/status$/)
  if (statusRoute && request.method === 'PATCH') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const { status } = await readJsonBody(request)
    const bookingId = decodeURIComponent(statusRoute[1])
    const result = await updateBookings(bookings => {
      const bookingIndex = bookings.findIndex(booking => booking.id === bookingId)
      if (bookingIndex < 0) return { nextBookings: bookings, result: { error: 404, message: 'Booking tidak ditemukan.' } }

      const currentIndex = STATUS_FLOW.indexOf(bookings[bookingIndex].status)
      if (STATUS_FLOW[currentIndex + 1] !== status) {
        return { nextBookings: bookings, result: { error: 400, message: 'Status booking harus dilanjutkan sesuai alur pelayanan.' } }
      }
      const updatedBookings = [...bookings]
      updatedBookings[bookingIndex] = { ...updatedBookings[bookingIndex], status }
      return { nextBookings: updatedBookings, result: { booking: updatedBookings[bookingIndex] } }
    })
    if (result.error) {
      jsonResponse(response, result.error, { error: result.message })
      return
    }
    jsonResponse(response, 200, result.booking)
    return
  }

  if (pathname === '/api/finance' && request.method === 'GET') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    let entries
    try {
      entries = JSON.parse(await readFile(FINANCE_FILE, 'utf8'))
      if (!Array.isArray(entries)) throw new Error('Finance data must be an array.')
    } catch (error) {
      if (error.code === 'ENOENT') entries = []
      else throw error
    }
    jsonResponse(response, 200, entries)
    return
  }

  if (pathname === '/api/finance' && request.method === 'POST') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const input = await readJsonBody(request)
    if (!validateFinanceEntry(input)) {
      jsonResponse(response, 400, { error: 'Data transaksi belum lengkap atau tidak valid.' })
      return
    }

    const entry = await runTransaction(async () => {
      const entries = await readRecords(FINANCE_FILE)
      const newEntry = {
        id: randomUUID(),
        type: input.type,
        category: input.category,
        description: input.description.trim(),
        amount: input.amount,
        date: input.date,
        paymentMethod: input.paymentMethod,
        reference: input.reference.trim(),
        createdAt: new Date().toISOString(),
      }
      await writeRecords([[FINANCE_FILE, [newEntry, ...entries]]])
      return newEntry
    })
    jsonResponse(response, 201, entry)
    return
  }

  const financeRoute = pathname.match(/^\/api\/finance\/([^/]+)$/)
  if (financeRoute && request.method === 'DELETE') {
    if (!isAdminRequest(request)) {
      jsonResponse(response, 401, { error: 'Sesi admin tidak valid.' })
      return
    }
    const id = decodeURIComponent(financeRoute[1])
    const result = await runTransaction(async () => {
      const entries = await readRecords(FINANCE_FILE)
      const nextRecords = entries.filter(entry => entry.id !== id)
      if (nextRecords.length === entries.length) return null
      await writeRecords([[FINANCE_FILE, nextRecords]])
      return { id }
    })
    if (!result) {
      jsonResponse(response, 404, { error: 'Transaksi tidak ditemukan.' })
      return
    }
    jsonResponse(response, 200, result)
    return
  }

  jsonResponse(response, 404, { error: 'Endpoint tidak ditemukan.' })
}

async function serveStatic(response, pathname) {
  let requestedPath = decodeURIComponent(pathname)
  if (requestedPath.endsWith('/')) requestedPath += 'index.html'
  const filePath = path.resolve(DIST_DIR, `.${requestedPath}`)
  if (filePath !== DIST_DIR && !filePath.startsWith(`${DIST_DIR}${path.sep}`)) {
    response.writeHead(403)
    response.end('Forbidden')
    return
  }

  let resolvedPath = filePath
  try {
    await stat(resolvedPath)
  } catch {
    resolvedPath = path.join(DIST_DIR, 'index.html')
  }

  try {
    const body = await readFile(resolvedPath)
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(resolvedPath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(body)
  } catch {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Frontend build is missing. Run npm run build first.')
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`)
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url.pathname)
      return
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      jsonResponse(response, 405, { error: 'Method tidak diizinkan.' })
      return
    }
    await serveStatic(response, url.pathname)
  } catch (error) {
    console.error('Request gagal diproses:', error)
    jsonResponse(response, error.status || 500, { error: error.status ? error.message : 'Terjadi kesalahan pada server.' })
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ChezNous server berjalan di port ${PORT}`)
})
