export function Sidebar({ page, setPage }) {
  const nav = [
    { id: 'overview',     icon: '◈', label: 'Overview'     },
    { id: 'trends',       icon: '⟁', label: 'Trends'       },
    { id: 'content',      icon: '✦', label: 'Content'      },
    { id: 'distribution', icon: '⇝', label: 'Distribution' },
    { id: 'performance',  icon: '▲', label: 'Performance'  },
    { id: 'fans',         icon: '◎', label: 'Fans'         },
    { id: 'comments',     icon: '⌘', label: 'Comments'     },
    { id: 'profile',      icon: '◉', label: 'Profile'      },
  ]

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>PRIESST OS</h1>
        <p>Growth Intelligence</p>
      </div>

      <nav className="sidebar-nav">
        {nav.map(item => (
          <button
            key={item.id}
            className={`nav-item${page === item.id ? ' active' : ''}`}
            onClick={() => setPage(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-status">
          <span className="status-dot" />
          <span>SYSTEM LIVE</span>
        </div>
      </div>
    </aside>
  )
}
