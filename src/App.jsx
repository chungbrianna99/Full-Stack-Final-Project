import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  generatePath,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './App.css'

const API_BASE = 'https://kitsu.io/api/edge'
const DASHBOARD_AUTHOR = 'Brianna Chung Z23744895'

function categoryTitlesForAnime(anime, categoriesById) {
  const refs = anime.relationships?.categories?.data
  if (!Array.isArray(refs)) return []
  return refs
    .map((r) => categoriesById[r.id])
    .filter((title) => typeof title === 'string' && title.length > 0)
}

function mean(values) {
  if (!values.length) return null
  const sum = values.reduce((a, b) => a + b, 0)
  return sum / values.length
}

function median(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2
}

function formatDate(iso) {
  if (iso == null || iso === '') return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

const CHART_TOOLTIP_PROPS = {
  contentStyle: {
    background: 'rgba(12, 10, 28, 0.96)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: 10,
    padding: '10px 12px',
  },
  labelStyle: { color: 'rgba(250, 245, 255, 0.92)' },
  itemStyle: { color: '#22d3ee' },
}

const CHART_AXIS_TICK = {
  fill: 'rgba(250, 245, 255, 0.45)',
  fontSize: 11,
}

const STATUS_BAR_COLORS = {
  finished: '#34d399',
  current: '#60a5fa',
  upcoming: '#fbbf24',
  unreleased: '#a78bfa',
  unknown: '#94a3b8',
}

function statusBarColor(status) {
  return STATUS_BAR_COLORS[status] ?? '#f472b6'
}

function formatUsersAxis(v) {
  if (typeof v !== 'number') return ''
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 10_000) return `${Math.round(v / 1000)}k`
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`
  return String(Math.round(v))
}

function ChartScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="chart-tooltip chart-tooltip--scatter">
      <p className="chart-tooltip__title">{row.title}</p>
      <p className="chart-tooltip__line">
        Rating: {row.stars} / 5
      </p>
      <p className="chart-tooltip__line">
        List users: {row.users.toLocaleString()}
      </p>
    </div>
  )
}

function IconDashboard() {
  return (
    <svg className="sidebar__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z"
      />
    </svg>
  )
}

function IconSearch() {
  return (
    <svg className="sidebar__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
      />
    </svg>
  )
}

function IconInfo() {
  return (
    <svg className="sidebar__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
      />
    </svg>
  )
}

function IconChevronLeft() {
  return (
    <svg className="detail-back__chevron" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z" />
    </svg>
  )
}

function Layout() {
  const navigate = useNavigate()

  function goToFilters() {
    navigate('/', { state: { focusSearch: true } })
  }

  return (
    <div className="shell">
      <aside className="shell__sidebar" aria-label="Primary">
        <div className="sidebar__brand">
          <span className="sidebar__logo" aria-hidden="true">
            映
          </span>
          <div>
            <span className="sidebar__name">AnimeDash</span>
            <span className="sidebar__tag">Kitsu · edge API</span>
          </div>
        </div>

        <nav className="sidebar__nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
            }
          >
            <IconDashboard />
            Dashboard
          </NavLink>
          <button type="button" className="sidebar__link" onClick={goToFilters}>
            <IconSearch />
            Search
          </button>
          <a className="sidebar__link" href="#about-panel">
            <IconInfo />
            About
          </a>
        </nav>

        <div className="sidebar__foot" id="about-panel">
          <p className="sidebar__author">{DASHBOARD_AUTHOR}</p>
        </div>
      </aside>

      <div className="shell__main" id="main-panel">
        <Outlet />
      </div>
    </div>
  )
}

function Dashboard() {
  const searchRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const [animeList, setAnimeList] = useState([])
  const [categoriesById, setCategoriesById] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [userCountMinBound, setUserCountMinBound] = useState('')
  const [userCountMaxBound, setUserCountMaxBound] = useState('')
  const [minStarRating, setMinStarRating] = useState(0)
  const [showCharts, setShowCharts] = useState(true)
  const [chartView, setChartView] = useState('both')

  useEffect(() => {
    if (!location.state?.focusSearch) return
    searchRef.current?.focus()
    document.getElementById('filter-panel')?.scrollIntoView({ behavior: 'smooth' })
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    let cancelled = false

    async function loadAnime() {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({
          'page[limit]': '20',
          sort: '-userCount',
          include: 'categories',
        })
        const res = await fetch(`${API_BASE}/anime?${params}`)
        if (!res.ok) throw new Error(`Request failed (${res.status})`)
        const json = await res.json()
        if (cancelled) return

        const catMap = {}
        for (const inc of json.included ?? []) {
          if (inc.type === 'categories' && inc.attributes?.title) {
            catMap[inc.id] = inc.attributes.title
          }
        }
        setCategoriesById(catMap)
        setAnimeList(json.data ?? [])
      } catch (e) {
        if (!cancelled) setError(e.message ?? 'Could not load anime.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAnime()
    return () => {
      cancelled = true
    }
  }, [])

  const categoryOptions = useMemo(() => {
    const titles = new Set()
    for (const item of animeList) {
      for (const t of categoryTitlesForAnime(item, categoriesById)) {
        titles.add(t)
      }
    }
    return [...titles].sort((a, b) => a.localeCompare(b))
  }, [animeList, categoriesById])

  const filteredAnime = animeList.filter((item) => {
    const attrs = item.attributes
    const title = (
      attrs.canonicalTitle ||
      attrs.titles?.en ||
      attrs.titles?.en_jp ||
      ''
    ).toLowerCase()
    const matchesSearch = title.includes(searchQuery.trim().toLowerCase())

    const cats = categoryTitlesForAnime(item, categoriesById)
    const matchesCategory =
      categoryFilter === 'all' || cats.includes(categoryFilter)

    const matchesStatus =
      statusFilter === 'all' || attrs.status === statusFilter

    const uc = attrs.userCount
    const minParsed = userCountMinBound.trim()
    const maxParsed = userCountMaxBound.trim()
    const minN = minParsed === '' ? null : Number.parseInt(minParsed, 10)
    const maxN = maxParsed === '' ? null : Number.parseInt(maxParsed, 10)
    let matchesUserBounds = true
    if (typeof uc === 'number' && !Number.isNaN(uc)) {
      if (minN != null && !Number.isNaN(minN) && uc < minN) matchesUserBounds = false
      if (maxN != null && !Number.isNaN(maxN) && uc > maxN) matchesUserBounds = false
    } else if (minParsed !== '' || maxParsed !== '') {
      matchesUserBounds = false
    }

    const stars =
      attrs.averageRating != null ? Number(attrs.averageRating) / 20 : null
    const matchesStarFloor =
      minStarRating <= 0 ||
      (stars != null && !Number.isNaN(stars) && stars >= minStarRating)

    return (
      matchesSearch &&
      matchesCategory &&
      matchesStatus &&
      matchesUserBounds &&
      matchesStarFloor
    )
  })

  const userCounts = filteredAnime
    .map((item) => item.attributes.userCount)
    .filter((n) => typeof n === 'number' && !Number.isNaN(n))

  const starScores = filteredAnime
    .map((item) => {
      const r = item.attributes.averageRating
      return r != null ? Number(r) / 20 : null
    })
    .filter((n) => n != null && !Number.isNaN(n))

  const stats = {
    loadedTotal: animeList.length,
    visibleCount: filteredAnime.length,
    meanUserCount: mean(userCounts),
    medianStars: median(starScores),
    userCountMin: userCounts.length ? Math.min(...userCounts) : null,
    userCountMax: userCounts.length ? Math.max(...userCounts) : null,
  }

  const statusMixData = useMemo(() => {
    const counts = {}
    for (const item of filteredAnime) {
      const raw = item.attributes.status || 'unknown'
      counts[raw] = (counts[raw] || 0) + 1
    }
    return Object.entries(counts)
      .map(([status, count]) => ({
        status,
        label:
          status === 'unknown'
            ? 'Unknown'
            : status.charAt(0).toUpperCase() + status.slice(1),
        count,
      }))
      .sort((a, b) => b.count - a.count)
  }, [filteredAnime])

  const ratingVersusEngagement = useMemo(() => {
    return filteredAnime
      .map((item) => {
        const a = item.attributes
        const r = a.averageRating
        if (r == null) return null
        const stars = Number(r) / 20
        if (Number.isNaN(stars)) return null
        const uc = a.userCount
        if (typeof uc !== 'number' || Number.isNaN(uc)) return null
        const full =
          a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled'
        return {
          id: item.id,
          title: full.length > 42 ? `${full.slice(0, 42)}…` : full,
          stars: Math.round(stars * 100) / 100,
          users: uc,
        }
      })
      .filter(Boolean)
  }, [filteredAnime])

  function resetFilters() {
    setSearchQuery('')
    setCategoryFilter('all')
    setStatusFilter('all')
    setUserCountMinBound('')
    setUserCountMaxBound('')
    setMinStarRating(0)
  }

  function scrollToTable() {
    document.getElementById('anime-table')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <header className="main__header">
        <h1 className="main__title">Anime catalog</h1>
        <p className="main__subtitle">
          Glass panels over a Tokyo-night backdrop — filter and browse your lineup.
        </p>
      </header>

      <section className="hero-stats" aria-label="Summary statistics">
        <article className="hero-stats__card">
          <p className="hero-stats__label">In view</p>
          <p className="hero-stats__value">{stats.visibleCount}</p>
          <p className="hero-stats__sub">of {stats.loadedTotal} loaded from API</p>
        </article>
        <article className="hero-stats__card">
          <p className="hero-stats__label">Median score</p>
          <p className="hero-stats__value hero-stats__value--mono">
            {stats.medianStars != null ? stats.medianStars.toFixed(2) : '—'}
          </p>
          <p className="hero-stats__sub">Stars out of 5 (filtered set)</p>
        </article>
        <article className="hero-stats__card hero-stats__card--accent">
          <p className="hero-stats__label">Avg. list activity</p>
          <p className="hero-stats__value">
            {stats.meanUserCount != null
              ? Math.round(stats.meanUserCount).toLocaleString()
              : '—'}
          </p>
          <p className="hero-stats__sub">Mean Kitsu user count</p>
        </article>
      </section>

      <section className="glass glass--filters" id="filter-panel">
        <div className="filter-toolbar">
          <label className="filter-toolbar__search">
            <span className="visually-hidden">Search titles</span>
            <input
              ref={searchRef}
              type="search"
              className="filter-toolbar__input"
              placeholder="Search anime title…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label className="filter-toolbar__select-wrap">
            <span className="filter-toolbar__mini-label">Category</span>
            <select
              className="filter-toolbar__select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All</option>
              {categoryOptions.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <div className="filter-toolbar__slider-wrap">
            <label className="filter-toolbar__mini-label" htmlFor="min-stars">
              Min rating: <strong>{minStarRating.toFixed(1)}</strong>
            </label>
            <input
              id="min-stars"
              type="range"
              className="filter-toolbar__range"
              min={0}
              max={5}
              step={0.5}
              value={minStarRating}
              onChange={(e) => setMinStarRating(Number(e.target.value))}
            />
          </div>
          <div className="filter-toolbar__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={scrollToTable}
            >
              View results
            </button>
            <button type="button" className="btn btn--ghost" onClick={resetFilters}>
              Reset
            </button>
          </div>
        </div>

        <div className="filter-advanced">
          <fieldset className="filter-advanced__fieldset">
            <legend className="filter-advanced__legend">Status</legend>
            <div className="filter-advanced__radios">
              {[
                ['all', 'All'],
                ['finished', 'Finished'],
                ['current', 'Current'],
                ['upcoming', 'Upcoming'],
                ['unreleased', 'Unreleased'],
              ].map(([value, label]) => (
                <label key={value} className="filter-advanced__radio">
                  <input
                    type="radio"
                    name="status-filter"
                    value={value}
                    checked={statusFilter === value}
                    onChange={() => setStatusFilter(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="filter-advanced__bounds">
            <span className="filter-advanced__legend">User count</span>
            <div className="filter-advanced__bound-inputs">
              <input
                type="number"
                className="filter-toolbar__input filter-toolbar__input--sm"
                placeholder="Min"
                min={0}
                value={userCountMinBound}
                onChange={(e) => setUserCountMinBound(e.target.value)}
              />
              <span className="filter-advanced__dash">—</span>
              <input
                type="number"
                className="filter-toolbar__input filter-toolbar__input--sm"
                placeholder="Max"
                min={0}
                value={userCountMaxBound}
                onChange={(e) => setUserCountMaxBound(e.target.value)}
              />
            </div>
          </div>
        </div>
      </section>

      {!loading && !error && filteredAnime.length > 0 && (
        <section
          className="dashboard-charts"
          id="dashboard-charts"
          aria-label="Data visualizations"
        >
          <div className="dashboard-charts__head">
            <div>
              <h2 className="dashboard-charts__heading">Stories in the data</h2>
              <p className="dashboard-charts__lede">
                Two views of the titles currently in your table — how production status
                breaks down, and whether higher ratings align with bigger list activity.
              </p>
            </div>
            <div className="chart-controls" aria-label="Chart controls">
              <button
                type="button"
                className="btn btn--ghost chart-controls__toggle"
                onClick={() => setShowCharts((v) => !v)}
                aria-expanded={showCharts}
                aria-controls="chart-panels"
              >
                {showCharts ? 'Hide charts' : 'Show charts'}
              </button>
              <div className="chart-controls__seg" role="group" aria-label="Choose visualization">
                {[
                  ['both', 'Both'],
                  ['status', 'Status'],
                  ['scatter', 'Rating vs Users'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`chart-controls__seg-btn${chartView === value ? ' chart-controls__seg-btn--active' : ''}`}
                    onClick={() => setChartView(value)}
                    aria-pressed={chartView === value}
                    disabled={!showCharts}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <article className="glass insights-panel" aria-label="How to read these charts">
            <h3 className="insights-panel__title">What’s interesting here</h3>
            <ul className="insights-panel__list">
              <li>
                <strong>Popularity isn’t the same as quality.</strong> Use the “Rating vs. list buzz” plot to spot
                high-rating, low-buzz gems and low-rating, high-buzz blockbusters.
              </li>
              <li>
                <strong>Try a “seasonal snapshot.”</strong> Set <em>Status</em> to <strong>Current</strong> and bump
                <em> Min rating</em> to <strong>3.5+</strong> to see whether the most-followed in-progress shows are also
                the most liked.
              </li>
              <li>
                <strong>Compare formats.</strong> Filter by a category you recognize (e.g., action, romance) and watch
                the status mix shift — finished back-catalog tends to dominate high user counts.
              </li>
            </ul>
          </article>

          {showCharts ? (
            <div className="dashboard-charts__grid" id="chart-panels">
              {(chartView === 'both' || chartView === 'status') && (
                <article className="glass chart-panel">
                  <div className="chart-panel__head">
                    <h3 className="chart-panel__title">Lifecycle mix</h3>
                    <p className="chart-panel__caption">
                      Count of series by Kitsu status in your filtered set. Finished
                      catalog giants often dominate the most-followed slice, while
                      seasonal runs show up as &ldquo;current.&rdquo;
                    </p>
                  </div>
                  <div className="chart-panel__plot" role="img" aria-label="Bar chart of series count by status">
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={statusMixData}
                        margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(255,255,255,0.08)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={CHART_AXIS_TICK}
                          tickLine={false}
                          axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={CHART_AXIS_TICK}
                          tickLine={false}
                          axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                          width={36}
                        />
                        <Tooltip
                          {...CHART_TOOLTIP_PROPS}
                          formatter={(value) => [`${value} series`, 'In view']}
                          labelFormatter={(label) => `Status: ${label}`}
                        />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                          {statusMixData.map((entry) => (
                            <Cell
                              key={entry.status}
                              fill={statusBarColor(entry.status)}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              )}

              {(chartView === 'both' || chartView === 'scatter') && (
                <article className="glass chart-panel">
                  <div className="chart-panel__head">
                    <h3 className="chart-panel__title">Rating vs. list buzz</h3>
                    <p className="chart-panel__caption">
                      Each point is one series: horizontal axis is average star score,
                      vertical axis is how many users added it to a list. A tight
                      cluster suggests critics and crowds agree; outliers can be cult
                      hits or controversial blockbusters.
                    </p>
                  </div>
                  {ratingVersusEngagement.length > 0 ? (
                    <div
                      className="chart-panel__plot"
                      role="img"
                      aria-label="Scatter plot of star rating versus user list count"
                    >
                      <ResponsiveContainer width="100%" height={280}>
                        <ScatterChart margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.08)"
                          />
                          <XAxis
                            type="number"
                            dataKey="stars"
                            name="Rating"
                            domain={[0, 5]}
                            tickCount={6}
                            tick={CHART_AXIS_TICK}
                            tickLine={false}
                            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                            label={{
                              value: 'Avg. stars (out of 5)',
                              position: 'bottom',
                              offset: 0,
                              fill: 'rgba(250, 245, 255, 0.4)',
                              fontSize: 11,
                            }}
                          />
                          <YAxis
                            type="number"
                            dataKey="users"
                            name="Users"
                            tickFormatter={formatUsersAxis}
                            tick={CHART_AXIS_TICK}
                            tickLine={false}
                            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                            width={44}
                            label={{
                              value: 'List users',
                              angle: -90,
                              position: 'insideLeft',
                              fill: 'rgba(250, 245, 255, 0.4)',
                              fontSize: 11,
                            }}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: '4 4' }}
                            content={<ChartScatterTooltip />}
                          />
                          <Scatter
                            data={ratingVersusEngagement}
                            fill="#f472b6"
                            fillOpacity={0.85}
                          />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="chart-panel__empty">
                      No rows in view have both a community score and user count — widen
                      your filters to plot this relationship.
                    </p>
                  )}
                </article>
              )}
            </div>
          ) : (
            <p className="charts-hidden" role="status">
              Charts are hidden. Use “Show charts” to bring visualizations back.
            </p>
          )}
        </section>
      )}

      {loading && (
        <p className="main__status main__status--loading">Loading catalog…</p>
      )}
      {error && (
        <p className="main__status main__status--error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && stats.loadedTotal < 10 && (
        <p className="main__status main__status--error" role="alert">
          Expected at least 10 items from the API; got {stats.loadedTotal}.
        </p>
      )}

      <section className="glass glass--table">
        <div className="table-head">
          <h2 className="table-head__title">Series data</h2>
          <p className="table-head__meta">
            {stats.userCountMin != null && stats.userCountMax != null
              ? `User count span (visible): ${stats.userCountMin.toLocaleString()} – ${stats.userCountMax.toLocaleString()}`
              : 'Adjust filters above to explore the list.'}
          </p>
        </div>

        {!loading && !error && filteredAnime.length > 0 && (
          <nav className="route-links" aria-label="Open detail pages">
            <span className="route-links__label">Jump to series</span>
            <ul className="route-links__list">
              {filteredAnime.map((item) => {
                const a = item.attributes
                const label =
                  a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled'
                return (
                  <li key={item.id}>
                    <Link className="route-links__link" to={`/anime/${item.id}`}>
                      {label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        )}

        <div className="table-scroll">
          <table className="data-table" id="anime-table">
            <thead>
              <tr>
                <th scope="col" className="data-table__th data-table__th--poster">
                  {' '}
                </th>
                <th scope="col">Title</th>
                <th scope="col">Score</th>
                <th scope="col">Episodes</th>
                <th scope="col">Format</th>
                <th scope="col">Status</th>
                <th scope="col" className="data-table__th--num">
                  Users
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAnime.map((item) => {
                const a = item.attributes
                const title =
                  a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled'
                const poster = a.posterImage?.tiny || a.posterImage?.small
                const stars = a.averageRating
                  ? (Number(a.averageRating) / 20).toFixed(1)
                  : null
                const ep = a.episodeCount
                const status = a.status || '—'
                const subtype = a.subtype || '—'
                const statusPill =
                  {
                    finished: 'finished',
                    current: 'current',
                    upcoming: 'upcoming',
                    unreleased: 'unreleased',
                  }[status] ?? 'default'

                return (
                  <tr key={item.id}>
                    <td className="data-table__poster">
                      {poster ? (
                        <img src={poster} alt="" className="data-table__img" loading="lazy" />
                      ) : (
                        <div className="data-table__img data-table__img--empty" />
                      )}
                    </td>
                    <td className="data-table__title">
                      <Link
                        className="data-table__title-link"
                        to={`/anime/${item.id}`}
                      >
                        {title}
                      </Link>
                    </td>
                    <td className="data-table__score">
                      {stars != null ? `${stars} ★` : '—'}
                    </td>
                    <td>{ep != null ? ep : '—'}</td>
                    <td>{subtype}</td>
                    <td>
                      <span className={`status-pill status-pill--${statusPill}`}>
                        {status}
                      </span>
                    </td>
                    <td className="data-table__num">
                      {typeof a.userCount === 'number'
                        ? a.userCount.toLocaleString()
                        : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!loading && !error && filteredAnime.length === 0 && (
          <p className="table-empty">
            No rows match — loosen filters or reset to see titles again.
          </p>
        )}
      </section>
    </>
  )
}

function AnimeDetail() {
  const { id } = useParams()
  const [anime, setAnime] = useState(null)
  const [categoriesById, setCategoriesById] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function loadOne() {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({ include: 'categories' })
        const res = await fetch(
          `${API_BASE}/anime/${encodeURIComponent(id)}?${params}`,
        )
        if (res.status === 404) throw new Error('Series not found.')
        if (!res.ok) throw new Error(`Request failed (${res.status})`)
        const json = await res.json()
        if (cancelled) return
        const catMap = {}
        for (const inc of json.included ?? []) {
          if (inc.type === 'categories' && inc.attributes?.title) {
            catMap[inc.id] = inc.attributes.title
          }
        }
        setCategoriesById(catMap)
        setAnime(json.data ?? null)
      } catch (e) {
        if (!cancelled) setError(e.message ?? 'Could not load this series.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadOne()
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <p className="main__status main__status--loading">Loading series…</p>
    )
  }

  if (error || !anime) {
    return (
      <>
        <header className="main__header">
        <Link to="/" className="detail-back">
          <IconChevronLeft />
          Back to catalog
        </Link>
          <h1 className="main__title">Series</h1>
        </header>
        <p className="main__status main__status--error" role="alert">
          {error || 'Something went wrong.'}
        </p>
      </>
    )
  }

  const a = anime.attributes
  const title =
    a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled'
  const cats = categoryTitlesForAnime(anime, categoriesById)
  const stars = a.averageRating
    ? (Number(a.averageRating) / 20).toFixed(2)
    : null
  const cover =
    a.coverImage?.large ||
    a.coverImage?.original ||
    a.posterImage?.large ||
    a.posterImage?.medium
  const posterSm = a.posterImage?.small || a.posterImage?.medium
  const synopsis = (a.synopsis || '').trim()
  const abbrev =
    Array.isArray(a.abbreviatedTitles) && a.abbreviatedTitles.length > 0
      ? a.abbreviatedTitles.filter(Boolean).join(' · ')
      : null
  const yt = a.youtubeVideoId
  const age = a.ageRating || a.ageRatingGuide || null
  const epLen =
    typeof a.episodeLength === 'number' && !Number.isNaN(a.episodeLength)
      ? `${a.episodeLength} min`
      : null
  const start = formatDate(a.startDate)
  const end = formatDate(a.endDate)
  const nextEp = formatDate(a.nextReleaseAt)

  const detailPath = generatePath('/anime/:id', { id })
  const directUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${detailPath}`
      : detailPath

  return (
    <>
      <header className="main__header">
        <Link to="/" className="detail-back">
          <IconChevronLeft />
          Back to catalog
        </Link>
        <h1 className="main__title">{title}</h1>
        <p className="main__subtitle">
          Full Kitsu record — synopsis, schedule, and metadata not shown in the table.
        </p>
        <p className="detail-permalink">
          <span className="detail-permalink__label">Direct link to this page</span>
          <a
            className="detail-permalink__url"
            href={directUrl}
            rel="bookmark"
          >
            {directUrl}
          </a>
        </p>
      </header>

      <article className="glass detail-card">
        <div className="detail-card__hero">
          {cover ? (
            <img
              className="detail-card__cover"
              src={cover}
              alt=""
              loading="lazy"
            />
          ) : posterSm ? (
            <img
              className="detail-card__cover detail-card__cover--poster"
              src={posterSm}
              alt=""
              loading="lazy"
            />
          ) : (
            <div
              className="detail-card__cover detail-card__cover--empty"
              aria-hidden="true"
            />
          )}
          <div className="detail-card__meta">
            <dl className="detail-dl">
              <div>
                <dt>Score</dt>
                <dd>{stars != null ? `${stars} / 5` : '—'}</dd>
              </div>
              <div>
                <dt>Episodes</dt>
                <dd>{a.episodeCount != null ? a.episodeCount : '—'}</dd>
              </div>
              <div>
                <dt>Format</dt>
                <dd>{a.subtype || '—'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{a.status || '—'}</dd>
              </div>
              <div>
                <dt>List users</dt>
                <dd>
                  {typeof a.userCount === 'number'
                    ? a.userCount.toLocaleString()
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Favorites</dt>
                <dd>
                  {typeof a.favoritesCount === 'number'
                    ? a.favoritesCount.toLocaleString()
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Episode length</dt>
                <dd>{epLen ?? '—'}</dd>
              </div>
              <div>
                <dt>Age rating</dt>
                <dd>{age ?? '—'}</dd>
              </div>
              <div>
                <dt>Started</dt>
                <dd>{start ?? '—'}</dd>
              </div>
              <div>
                <dt>Ended</dt>
                <dd>{end ?? '—'}</dd>
              </div>
              <div>
                <dt>Next release</dt>
                <dd>{nextEp ?? '—'}</dd>
              </div>
            </dl>
            {cats.length > 0 && (
              <p className="detail-card__tags">
                <span className="detail-card__tags-label">Categories</span>
                {cats.map((c) => (
                  <span key={c} className="detail-tag">
                    {c}
                  </span>
                ))}
              </p>
            )}
            {abbrev && (
              <p className="detail-card__abbrev">
                <span className="detail-card__tags-label">Also known as</span>
                {abbrev}
              </p>
            )}
            {yt && (
              <p className="detail-card__yt">
                <a
                  className="detail-card__yt-link"
                  href={`https://www.youtube.com/watch?v=${encodeURIComponent(yt)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Watch trailer on YouTube
                </a>
              </p>
            )}
          </div>
        </div>
        <div className="detail-card__body">
          <h2 className="detail-card__synopsis-title">Synopsis</h2>
          {synopsis ? (
            <p className="detail-card__synopsis">{synopsis}</p>
          ) : (
            <p className="detail-card__synopsis detail-card__synopsis--muted">
              No synopsis available from the API.
            </p>
          )}
        </div>
      </article>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="anime/:id" element={<AnimeDetail />} />
      </Route>
    </Routes>
  )
}
