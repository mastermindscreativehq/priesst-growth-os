import { useState }           from 'react'
import './App.css'
import { Sidebar }            from './components/Sidebar'
import { Overview }           from './pages/Overview'
import { Trends }             from './pages/Trends'
import { ContentPage }        from './pages/ContentPage'
import { DistributionPage }   from './pages/DistributionPage'
import { PerformancePage }    from './pages/PerformancePage'
import { FansPage }           from './pages/FansPage'
import { ProfilePage }        from './pages/ProfilePage'
import { CommentsPage }       from './pages/CommentsPage'

const PAGES = {
  overview:     Overview,
  trends:       Trends,
  content:      ContentPage,
  distribution: DistributionPage,
  performance:  PerformancePage,
  fans:         FansPage,
  comments:     CommentsPage,
  profile:      ProfilePage,
}

function App() {
  const [page, setPage] = useState('overview')
  const Page = PAGES[page] ?? Overview

  return (
    <div className="app-shell">
      <Sidebar page={page} setPage={setPage} />
      <main className="page-content">
        <Page />
      </main>
    </div>
  )
}

export default App
