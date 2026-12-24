
import { NavLink } from 'react-router-dom'

const menuItems = [
  { label: 'Dashboard', path: '/' },
  { label: 'Assessment', path: '/assessment' },
  { label: 'My Progress', path: '/progress' },
  { label: 'Recommendations', path: '/recommendations' },
]

function Sidebar() {
  return (
    <aside className="sidebar">
      <p className="sidebar-heading">LEARNING MENU</p>

      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

export default Sidebar
