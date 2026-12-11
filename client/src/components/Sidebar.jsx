import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const links = [
  { to: '/', label: 'Dashboard', icon: '▦', end: true },
  { to: '/projects', label: 'Projects', icon: '◇' },
  { to: '/tasks', label: 'My Tasks', icon: '✓' },
]

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="sidebar">
      <NavLink className="brand" to="/" aria-label="DevTrack home">
        <span className="brand-mark">D</span>
        <span>devtrack</span>
      </NavLink>
      <span className="sidebar-caption">WORKSPACE</span>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {links.map(({ to, label, icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (
            `nav-link${isActive ? ' active' : ''}`
          )}>
            <span className="nav-icon" aria-hidden="true">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="user-avatar">{user?.name?.slice(0, 1).toUpperCase() || 'U'}</div>
        <div className="user-identity">
          <strong>{user?.name || 'Developer'}</strong>
          <span>{user?.email || ''}</span>
        </div>
        <button className="logout-button" type="button" onClick={handleLogout} aria-label="Logout">
          ↗
        </button>
      </div>
    </aside>
  )
}
