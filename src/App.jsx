import { useEffect, useMemo, useRef, useState } from 'react'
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

function App() {
  const searchRef = useRef(null)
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

  function focusSearch() {
    searchRef.current?.focus()
    document.getElementById('filter-panel')?.scrollIntoView({ behavior: 'smooth' })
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
          <a className="sidebar__link sidebar__link--active" href="#main-panel">
            <IconDashboard />
            Dashboard
          </a>
          <button type="button" className="sidebar__link" onClick={focusSearch}>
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
                      <td className="data-table__title">{title}</td>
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
      </div>
    </div>
  )
}

export default App
