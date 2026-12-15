import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Admin from './pages/Admin'
import Home from './pages/Home'
import About from './pages/About'
import Menu from './pages/Menu'
import Games from './pages/Games'
import Checkout from './pages/Checkout'
import Booking from './pages/Booking'

function PublicSite() {
  const [isBookingComplete, setIsBookingComplete] = useState(false)

  return (
    <>
      {!isBookingComplete && <Navbar />}
      <main>
        <Routes>
          <Route path="/"         element={<Home />} />
          <Route path="/about"    element={<About />} />
          <Route path="/menu"     element={<Menu />} />
          <Route path="/games"    element={<Games />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/booking"  element={<Booking onSuccessChange={setIsBookingComplete} />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Admin />} />
      <Route path="*" element={<PublicSite />} />
    </Routes>
  )
}

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </CartProvider>
  )
}
