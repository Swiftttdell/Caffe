import { DollarSign, Download } from 'lucide-react'
import Kasir from '../../../kasir/Kasir'
import AdminFeaturePage from './AdminFeatures'
import { BookingCalendar, OverviewPage } from './BookingPages'
import { CatalogManagement, InventoryManagement } from './CatalogInventory'
import FinancePage from './FinancePage'
import OrdersPage from './OrdersPage'

export default function AdminPageContent({
  activePage,
  setActivePage,
  error,
  bookings,
  financeEntries,
  inventory,
  orders,
  menuItems,
  boardgames,
  isLoading,
  updatingId,
  savingId,
  isCashierSaving,
  query,
  setQuery,
  filter,
  setFilter,
  bookingDate,
  setBookingDate,
  calendarMonth,
  setCalendarMonth,
  typeFilter,
  setTypeFilter,
  catalogForm,
  setCatalogForm,
  editingItemId,
  isCatalogSaving,
  inventoryForm,
  setInventoryForm,
  inventoryEditingId,
  isInventorySaving,
  purchaseForm,
  setPurchaseForm,
  isPurchaseSaving,
  purchaseError,
  visibleBookings,
  refreshOrders,
  confirmOrderPayment,
  saveOrderChanges,
  removeOrder,
  saveCashierOrder,
  exportFinanceEntries,
  removeFinanceEntry,
  handleRefresh,
  exportBookings,
  advanceBooking,
  saveCatalog,
  editCatalogItem,
  editInventoryItem,
  toggleCatalogItem,
  resetCatalogForm,
  saveInventory,
  removeInventoryItem,
  saveInventoryPurchase,
  cancelInventoryEdit,
}) {
  if (activePage === 'overview') {
    return (
      <>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <OverviewPage bookings={bookings} financeEntries={financeEntries} inventory={inventory} />
      </>
    )
  }

  if (activePage === 'orders') {
    return (
      <OrdersPage
        orders={orders}
        menuItems={menuItems}
        error={error}
        isLoading={isLoading}
        updatingId={updatingId}
        onRefresh={refreshOrders}
        onMarkPaid={confirmOrderPayment}
        onUpdateOrder={saveOrderChanges}
        onDeleteOrder={removeOrder}
      />
    )
  }

  if (activePage === 'cashier') {
    return (
      <Kasir
        menuItems={menuItems}
        pendingOrderCount={orders.filter(order => order.paymentStatus === 'pending').length}
        isSaving={isCashierSaving}
        onCreateOrder={saveCashierOrder}
        onViewOrders={() => setActivePage('orders')}
      />
    )
  }

  if (activePage === 'finance') {
    return (
      <>
        <div className="admin-heading admin-heading--finance">
          <div><span className="admin-eyebrow">PENGELOLAAN KEUANGAN</span><h1>Keuangan Cafe</h1><p>Pantau arus kas dan ringkasan pembayaran operasional.</p></div>
          <div className="finance-heading-actions"><div className="admin-count"><DollarSign size={17} /><span><strong>{financeEntries.length}</strong> transaksi tercatat</span></div><button className="finance-export" type="button" onClick={exportFinanceEntries}><Download size={15} /> Export Excel</button></div>
        </div>
        <FinancePage
          entries={financeEntries}
          error={error}
          query={query}
          setQuery={setQuery}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          savingId={savingId}
          onDelete={removeFinanceEntry}
        />
      </>
    )
  }

  if (activePage === 'bookings') {
    return (
      <BookingCalendar
        bookings={bookings}
        visibleBookings={visibleBookings}
        query={query}
        setQuery={setQuery}
        filter={filter}
        setFilter={setFilter}
        bookingDate={bookingDate}
        setBookingDate={setBookingDate}
        calendarMonth={calendarMonth}
        setCalendarMonth={setCalendarMonth}
        isLoading={isLoading}
        onRefresh={handleRefresh}
        onExport={exportBookings}
        onAdvance={advanceBooking}
        updatingId={updatingId}
        error={error}
      />
    )
  }

  if (activePage === 'menu' || activePage === 'games') {
    return (
      <CatalogManagement
        kind={activePage}
        items={activePage === 'menu' ? menuItems : boardgames}
        form={catalogForm}
        setForm={setCatalogForm}
        editingItemId={editingItemId}
        isSaving={isCatalogSaving}
        error={error}
        onSubmit={saveCatalog}
        onEdit={editInventoryItem}
        onToggle={item => toggleCatalogItem(activePage, item)}
        onCancel={resetCatalogForm}
      />
    )
  }

  if (['promotions', 'activity', 'settings'].includes(activePage)) {
    return <AdminFeaturePage page={activePage} />
  }

  return (
    <InventoryManagement
      inventory={inventory}
      form={inventoryForm}
      setForm={setInventoryForm}
      editingId={inventoryEditingId}
      isSaving={isInventorySaving}
      error={error}
      onSubmit={saveInventory}
      onEdit={editCatalogItem}
      onDelete={removeInventoryItem}
      onCancel={cancelInventoryEdit}
      purchaseForm={purchaseForm}
      setPurchaseForm={setPurchaseForm}
      isPurchaseSaving={isPurchaseSaving}
      purchaseError={purchaseError}
      onPurchaseSubmit={saveInventoryPurchase}
    />
  )
}
