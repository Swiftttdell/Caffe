import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addInventoryItem, addInventoryPurchase, adminLogin, adminLogout,
  BOOKING_STATUSES, checkAdminSession, deleteFinanceEntry, deleteInventoryItem,
  createOrder, deleteOrder, getBookings, getCatalogOverrides, getFinanceEntries, getInventory,
  getOrders, markOrderPaid, updateBookingStatus, updateInventoryItem, updateOrder, saveCatalogItem,
} from '../../data/bookingStore'
import { createFinanceWorkbook } from '../../data/financeWorkbook'
import { ALL_MENU, applyCatalogOverrides, BOARDGAMES, formatPrice } from '../../data/menuData'
import AdminLogin from './AdminLogin'
import AdminPageContent from './AdminPageContent'
import AdminShell from './AdminShell'
import { catalogId, localDateValue, newPurchaseId, PAYMENT_METHODS } from './utils'
import '../Admin.css'

export default function Admin() {
  const [usernameInput, setUsernameInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [adminUsername, setAdminUsername] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [bookings, setBookings] = useState([])
  const [orders, setOrders] = useState([])
  const [financeEntries, setFinanceEntries] = useState([])
  const [menuItems, setMenuItems] = useState(ALL_MENU)
  const [boardgames, setBoardgames] = useState(BOARDGAMES)
  const [inventory, setInventory] = useState([])
  const [activePage, setActivePage] = useState('overview')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const sidebarToggleRef = useRef(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [bookingDate, setBookingDate] = useState(localDateValue())
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = new Date()
    date.setDate(1)
    return date
  })
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCashierSaving, setIsCashierSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState('')
  const [savingId, setSavingId] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [editingItemId, setEditingItemId] = useState('')
  const [isCatalogSaving, setIsCatalogSaving] = useState(false)
  const [inventoryEditingId, setInventoryEditingId] = useState('')
  const [isInventorySaving, setIsInventorySaving] = useState(false)
  const [inventoryForm, setInventoryForm] = useState({ name: '', unit: 'pcs', quantity: '', minimum: '' })
  const [isPurchaseSaving, setIsPurchaseSaving] = useState(false)
  const [purchaseError, setPurchaseError] = useState('')
  const [purchaseForm, setPurchaseForm] = useState({
    id: newPurchaseId(), inventoryId: '', quantity: '', unitCost: '',
    date: localDateValue(), paymentMethod: PAYMENT_METHODS[0], reference: '',
  })
  const [catalogForm, setCatalogForm] = useState({
    name: '', category: 'food', price: '', description: '', image: '', tag: '',
    players: '2–4', duration: '30 min', difficulty: 'Easy', isActive: true,
  })
  const loadBookings = useCallback(async () => {
    const savedBookings = await getBookings()
    setBookings(savedBookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)))
  }, [])
  const loadOrders = useCallback(async () => {
    const savedOrders = await getOrders()
    setOrders(savedOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)))
  }, [])
  const loadFinanceEntries = useCallback(async () => {
    const savedEntries = await getFinanceEntries()
    setFinanceEntries(savedEntries.sort((a, b) => new Date(`${b.date}T${b.createdAt?.slice(11, 19) || '00:00:00'}`) - new Date(`${a.date}T${a.createdAt?.slice(11, 19) || '00:00:00'}`)))
  }, [])
  const loadCatalog = useCallback(async () => {
    const overrides = await getCatalogOverrides()
    setMenuItems(applyCatalogOverrides(ALL_MENU, overrides.menu, { includeInactive: true }))
    setBoardgames(applyCatalogOverrides(BOARDGAMES, overrides.games, { includeInactive: true }))
  }, [])
  const loadInventory = useCallback(async () => {
    setInventory(await getInventory())
  }, [])
  const loadDashboardData = useCallback(() => Promise.all([
    loadBookings(), loadOrders(), loadFinanceEntries(), loadCatalog(), loadInventory(),
  ]), [loadBookings, loadOrders, loadFinanceEntries, loadCatalog, loadInventory])
  const refreshOrders = async () => {
    setIsLoading(true)
    setError('')
    try {
      await loadOrders()
    } catch (loadError) {
      setError(loadError.message || 'Data pesanan gagal diperbarui.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    checkAdminSession()
      .then(async session => {
        setAdminUsername(session.username)
        setIsAuthenticated(true)
        await loadDashboardData()
      })
      .catch(sessionError => {
        if (sessionError.status !== 401) setError(sessionError.message || 'Sesi admin tidak dapat diperiksa.')
      })
      .finally(() => setIsCheckingSession(false))
  }, [loadDashboardData])

  useEffect(() => {
    if (!isAuthenticated) return undefined
    const intervalId = window.setInterval(() => {
      Promise.all([loadBookings(), loadOrders(), loadFinanceEntries()]).catch(loadError => {
        setError(loadError.message || 'Data dashboard gagal diperbarui.')
      })
    }, 10000)
    return () => window.clearInterval(intervalId)
  }, [isAuthenticated, loadBookings, loadOrders, loadFinanceEntries])

  useEffect(() => {
    if (!isSidebarOpen) return undefined
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false)
        sidebarToggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isSidebarOpen])

  useEffect(() => {
    if (editingItemId) return
    setCatalogForm(current => ({
      ...current,
      category: activePage === 'games' ? 'Strategy' : 'food',
    }))
  }, [activePage, editingItemId])

  const visibleBookings = useMemo(() => bookings.filter(booking => {
    const matchesSearch = `${booking.name} ${booking.phone} ${booking.id}`.toLowerCase().includes(query.toLowerCase())
    const matchesStatus = filter === 'all' || booking.status !== 'completed'
    const matchesDate = !bookingDate || booking.date === bookingDate
    return matchesSearch && matchesStatus && matchesDate
  }), [bookings, bookingDate, filter, query])

  const handleLogin = async event => {
    event.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      const session = await adminLogin(usernameInput.trim(), passwordInput)
      setAdminUsername(session.username)
      setIsAuthenticated(true)
      setPasswordInput('')
      await loadDashboardData()
    } catch (loginError) {
      setError(loginError.message || 'Login admin gagal.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await adminLogout()
    } catch (logoutError) {
      setError(logoutError.message || 'Sesi admin gagal ditutup.')
    }
    setBookings([])
    setOrders([])
    setFinanceEntries([])
    setInventory([])
    setAdminUsername('')
    setIsAuthenticated(false)
  }

  const handleRefresh = async () => {
    setIsLoading(true)
    setError('')
    try {
      await loadDashboardData()
    } catch (loadError) {
      setError(loadError.message || 'Data booking gagal diperbarui.')
    } finally {
      setIsLoading(false)
    }
  }

  const advanceBooking = async (booking, status) => {
    setUpdatingId(booking.id)
    setError('')
    try {
      const updatedBooking = await updateBookingStatus(booking.id, status)
      setBookings(current => current.map(item => item.id === updatedBooking.id ? updatedBooking : item))
    } catch (updateError) {
      setError(updateError.message || 'Status booking gagal diperbarui.')
    } finally {
      setUpdatingId('')
    }
  }

  const confirmOrderPayment = async order => {
    if (!window.confirm(`Konfirmasi bahwa pembayaran sebesar ${formatPrice(order.totalAmount)} untuk pesanan ${order.id} sudah benar-benar diterima?`)) return null
    const paymentUpdateId = `payment:${order.id}`
    setUpdatingId(paymentUpdateId)
    setError('')
    try {
      const updatedOrder = await markOrderPaid(order.id)
      setOrders(current => current.map(item => item.id === updatedOrder.id ? updatedOrder : item))
      await loadFinanceEntries()
      return updatedOrder
    } catch (paymentError) {
      setError(paymentError.message || 'Pembayaran pesanan gagal dikonfirmasi.')
      return null
    } finally {
      setUpdatingId('')
    }
  }

  const saveOrderChanges = async order => {
    setUpdatingId(`order-edit:${order.id}`)
    setError('')
    try {
      const savedOrder = await updateOrder(order)
      setOrders(current => current.map(item => item.id === savedOrder.id ? savedOrder : item))
      return savedOrder
    } catch (updateError) {
      setError(updateError.message || 'Pesanan gagal diperbarui.')
      return null
    } finally {
      setUpdatingId('')
    }
  }

  const removeOrder = async order => {
    setUpdatingId(`order-delete:${order.id}`)
    setError('')
    try {
      await deleteOrder(order.id)
      setOrders(current => current.filter(item => item.id !== order.id))
    } catch (deleteError) {
      setError(deleteError.message || 'Pesanan gagal dihapus.')
    } finally {
      setUpdatingId('')
    }
  }

  const saveCashierOrder = async order => {
    setIsCashierSaving(true)
    try {
      const savedOrder = await createOrder(order)
      setOrders(current => [savedOrder, ...current])
      return savedOrder
    } finally {
      setIsCashierSaving(false)
    }
  }

  const removeFinanceEntry = async entry => {
    if (!window.confirm(`Hapus catatan "${entry.description}" sebesar ${formatPrice(entry.amount)}?`)) return
    setError('')
    setSavingId(entry.id)
    try {
      await deleteFinanceEntry(entry.id)
      setFinanceEntries(current => current.filter(item => item.id !== entry.id))
    } catch (deleteError) {
      setError(deleteError.message || 'Transaksi gagal dihapus.')
    } finally {
      setSavingId('')
    }
  }

  const exportFinanceEntries = () => {
    setError('')
    const rows = [
      ['Tanggal', 'Jenis', 'Kategori', 'Deskripsi', 'Nominal', 'Metode pembayaran', 'Referensi'],
      ...financeEntries.map(entry => [
        entry.date,
        entry.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        entry.category,
        entry.description,
        entry.amount,
        entry.paymentMethod,
        entry.reference,
      ]),
    ]
    try {
      const url = URL.createObjectURL(createFinanceWorkbook(rows))
      const link = document.createElement('a')
      link.href = url
      link.download = `laporan-keuangan-${localDateValue()}.xlsx`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (exportError) {
      setError(exportError.message || 'Laporan keuangan gagal diekspor.')
    }
  }

  const exportBookings = () => {
    const rows = [
      ['ID', 'Nama', 'No. WhatsApp', 'Tanggal', 'Jam', 'Durasi', 'Jumlah orang', 'Status', 'Boardgame', 'Catatan'],
      ...visibleBookings.map(booking => [
        booking.id, booking.name, booking.phone, booking.date, booking.time, booking.duration,
        booking.guests, BOOKING_STATUSES.find(status => status.id === booking.status)?.label || booking.status,
        (booking.games || []).join('; '), booking.notes,
      ]),
    ]
    const csv = rows.map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `laporan-booking-${bookingDate || localDateValue()}.csv`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const resetCatalogForm = () => {
    setEditingItemId('')
    setCatalogForm({
      name: '', category: activePage === 'games' ? 'Strategy' : 'food', price: '',
      description: '', image: '', tag: '', players: '2–4', duration: '30 min',
      difficulty: 'Easy', isActive: true,
    })
  }

  const editCatalogItem = item => {
    setEditingItemId(item.id)
    setCatalogForm({
      name: item.name,
      category: item.category,
      price: item.price ?? '',
      description: item.description || '',
      image: item.image || '',
      tag: item.tag || '',
      players: item.players || '2–4',
      duration: item.duration || '30 min',
      difficulty: item.difficulty || 'Easy',
      isActive: item.isActive !== false,
    })
  }

  const saveCatalog = async event => {
    event.preventDefault()
    const kind = activePage === 'games' ? 'games' : 'menu'
    const id = editingItemId || catalogId(catalogForm.name, kind)
    const item = kind === 'menu'
      ? { ...catalogForm, id, price: Number(catalogForm.price), isActive: catalogForm.isActive }
      : {
        id, name: catalogForm.name, category: catalogForm.category,
        players: catalogForm.players, duration: catalogForm.duration,
        difficulty: catalogForm.difficulty, isActive: catalogForm.isActive,
      }

    setIsCatalogSaving(true)
    setError('')
    try {
      const saved = await saveCatalogItem(kind, item)
      if (kind === 'menu') {
        setMenuItems(current => applyCatalogOverrides(current, [saved], { includeInactive: true }))
      } else {
        setBoardgames(current => applyCatalogOverrides(current, [saved], { includeInactive: true }))
      }
      resetCatalogForm()
    } catch (saveError) {
      setError(saveError.message || 'Data katalog gagal disimpan.')
    } finally {
      setIsCatalogSaving(false)
    }
  }

  const toggleCatalogItem = async (kind, item) => {
    setIsCatalogSaving(true)
    setError('')
    try {
      const saved = await saveCatalogItem(kind, { ...item, isActive: item.isActive === false })
      if (kind === 'menu') {
        setMenuItems(current => applyCatalogOverrides(current, [saved], { includeInactive: true }))
      } else {
        setBoardgames(current => applyCatalogOverrides(current, [saved], { includeInactive: true }))
      }
    } catch (saveError) {
      setError(saveError.message || 'Status katalog gagal diperbarui.')
    } finally {
      setIsCatalogSaving(false)
    }
  }

  const saveInventory = async event => {
    event.preventDefault()
    const item = {
      ...(inventoryEditingId ? { id: inventoryEditingId } : {}),
      name: inventoryForm.name,
      unit: inventoryForm.unit,
      quantity: Number(inventoryForm.quantity),
      minimum: Number(inventoryForm.minimum),
    }
    setIsInventorySaving(true)
    setError('')
    try {
      const saved = inventoryEditingId
        ? await updateInventoryItem(item)
        : await addInventoryItem(item)
      setInventory(current => inventoryEditingId
        ? current.map(record => record.id === saved.id ? saved : record)
        : [saved, ...current])
      setInventoryEditingId('')
      setInventoryForm({ name: '', unit: 'pcs', quantity: '', minimum: '' })
    } catch (saveError) {
      setError(saveError.message || 'Stok gagal disimpan.')
    } finally {
      setIsInventorySaving(false)
    }
  }

  const editInventoryItem = item => {
    setInventoryEditingId(item.id)
    setInventoryForm({
      name: item.name, unit: item.unit,
      quantity: String(item.quantity), minimum: String(item.minimum),
    })
  }

  const removeInventoryItem = async item => {
    if (!window.confirm(`Hapus stok "${item.name}"?`)) return
    setError('')
    try {
      await deleteInventoryItem(item.id)
      setInventory(current => current.filter(record => record.id !== item.id))
    } catch (deleteError) {
      setError(deleteError.message || 'Data stok gagal dihapus.')
    }
  }

  const saveInventoryPurchase = async event => {
    event.preventDefault()
    setIsPurchaseSaving(true)
    setPurchaseError('')
    try {
      await addInventoryPurchase({
        ...purchaseForm,
        quantity: Number(purchaseForm.quantity),
        unitCost: Number(purchaseForm.unitCost),
      })
      await Promise.all([loadInventory(), loadFinanceEntries()])
      setPurchaseForm(current => ({
        ...current,
        id: newPurchaseId(),
        quantity: '',
        unitCost: '',
        date: localDateValue(),
        reference: '',
      }))
    } catch (saveError) {
      setPurchaseError(saveError.message || 'Pembelian stok gagal disimpan.')
    } finally {
      setIsPurchaseSaving(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <AdminLogin
        isCheckingSession={isCheckingSession}
        username={usernameInput}
        password={passwordInput}
        error={error}
        isLoading={isLoading}
        onUsernameChange={event => setUsernameInput(event.target.value)}
        onPasswordChange={event => setPasswordInput(event.target.value)}
        onSubmit={handleLogin}
      />
    )
  }

  const closeSidebar = () => {
    if (!isSidebarOpen) return
    setIsSidebarOpen(false)
    sidebarToggleRef.current?.focus()
  }

  return (
    <AdminShell
      adminUsername={adminUsername}
      activePage={activePage}
      setActivePage={setActivePage}
      isSidebarOpen={isSidebarOpen}
      setIsSidebarOpen={setIsSidebarOpen}
      sidebarToggleRef={sidebarToggleRef}
      orders={orders}
      onLogout={handleLogout}
      closeSidebar={closeSidebar}
    >
      <AdminPageContent
        activePage={activePage}
        setActivePage={setActivePage}
        error={error}
        bookings={bookings}
        financeEntries={financeEntries}
        inventory={inventory}
        orders={orders}
        menuItems={menuItems}
        boardgames={boardgames}
        isLoading={isLoading}
        updatingId={updatingId}
        savingId={savingId}
        isCashierSaving={isCashierSaving}
        query={query}
        setQuery={setQuery}
        filter={filter}
        setFilter={setFilter}
        bookingDate={bookingDate}
        setBookingDate={setBookingDate}
        calendarMonth={calendarMonth}
        setCalendarMonth={setCalendarMonth}
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
        catalogForm={catalogForm}
        setCatalogForm={setCatalogForm}
        editingItemId={editingItemId}
        isCatalogSaving={isCatalogSaving}
        inventoryForm={inventoryForm}
        setInventoryForm={setInventoryForm}
        inventoryEditingId={inventoryEditingId}
        isInventorySaving={isInventorySaving}
        purchaseForm={purchaseForm}
        setPurchaseForm={setPurchaseForm}
        isPurchaseSaving={isPurchaseSaving}
        purchaseError={purchaseError}
        visibleBookings={visibleBookings}
        refreshOrders={refreshOrders}
        confirmOrderPayment={confirmOrderPayment}
        saveOrderChanges={saveOrderChanges}
        removeOrder={removeOrder}
        saveCashierOrder={saveCashierOrder}
        exportFinanceEntries={exportFinanceEntries}
        removeFinanceEntry={removeFinanceEntry}
        handleRefresh={handleRefresh}
        exportBookings={exportBookings}
        advanceBooking={advanceBooking}
        saveCatalog={saveCatalog}
        editCatalogItem={editCatalogItem}
        editInventoryItem={editInventoryItem}
        toggleCatalogItem={toggleCatalogItem}
        resetCatalogForm={resetCatalogForm}
        saveInventory={saveInventory}
        removeInventoryItem={removeInventoryItem}
        saveInventoryPurchase={saveInventoryPurchase}
        cancelInventoryEdit={() => {
          setInventoryEditingId('')
          setInventoryForm({ name: '', unit: 'pcs', quantity: '', minimum: '' })
        }}
      />
    </AdminShell>
  )
}
