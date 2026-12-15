import { Coffee } from 'lucide-react'

export default function AdminLogin({
  isCheckingSession,
  username,
  password,
  error,
  isLoading,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
}) {
  if (isCheckingSession) {
    return <main className="admin-login"><p className="admin-session-check">Memeriksa sesi admin...</p></main>
  }

  return (
    <main className="admin-login">
      <form className="admin-login__card" onSubmit={onSubmit}>
        <a className="admin-brand" href="/">
          <span className="admin-brand__mark"><Coffee size={21} /></span>
          <span><strong>ChezNous</strong><small>BOARDGAME CAFE</small></span>
        </a>
        <span className="admin-eyebrow">AKSES ADMIN</span>
        <h1>Masuk ke dashboard</h1>
        <p>Masuk menggunakan akun admin.</p>
        <label htmlFor="admin-username">Username</label>
        <input id="admin-username" autoComplete="username" value={username} onChange={onUsernameChange} required />
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={onPasswordChange} required />
        {error && <span className="admin-error" role="alert">{error}</span>}
        <button type="submit" disabled={isLoading}>{isLoading ? 'Memeriksa...' : 'Masuk'}</button>
        <a className="admin-login__back" href="/">Kembali ke website</a>
      </form>
    </main>
  )
}
