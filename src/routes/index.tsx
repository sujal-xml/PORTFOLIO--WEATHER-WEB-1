import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
)

export const Route = createFileRoute('/')({
  component: WeatherDashboard,
})

// ─── Types ──────────────────────────────────────────────────────────────────

interface WeatherData {
  current: any
  forecast: any
  air: any | null
  uv: any | null
}

type ChartTab = 'temperature' | 'humidity' | 'wind' | 'rain'

// ─── Mock Data ───────────────────────────────────────────────────────────────

function buildMockData(): WeatherData {
  const now = Math.floor(Date.now() / 1000)
  const list = Array.from({ length: 40 }, (_, i) => {
    const dt = now + i * 3 * 3600
    const h = new Date(dt * 1000).getHours()
    const base = 17
    const diurnal = -Math.cos(((h - 6) / 24) * 2 * Math.PI) * 7
    const temp = base + diurnal + (Math.random() - 0.5) * 2
    const isRainy = i % 13 < 4
    return {
      dt,
      dt_txt: new Date(dt * 1000).toISOString().replace('T', ' ').slice(0, 19),
      main: {
        temp: +temp.toFixed(1),
        temp_min: +(temp - 2).toFixed(1),
        temp_max: +(temp + 2).toFixed(1),
        humidity: Math.round(68 - diurnal * 1.8 + Math.random() * 8),
      },
      weather: [
        {
          main: isRainy ? 'Rain' : i % 7 < 2 ? 'Clear' : 'Clouds',
          description: isRainy ? 'light rain' : i % 7 < 2 ? 'clear sky' : 'few clouds',
          icon: isRainy ? '10d' : i % 7 < 2 ? '01d' : '02d',
        },
      ],
      wind: { speed: +(4 + Math.random() * 5).toFixed(1), deg: Math.round(250 + Math.random() * 60) },
      pop: isRainy ? 0.5 + Math.random() * 0.4 : Math.random() * 0.15,
    }
  })

  return {
    current: {
      name: 'San Francisco',
      sys: { country: 'US', sunrise: now - 3600 * 5, sunset: now + 3600 * 5 },
      coord: { lat: 37.7749, lon: -122.4194 },
      weather: [{ main: 'Clouds', description: 'partly cloudy', icon: '02d' }],
      main: { temp: 17.4, feels_like: 16.1, humidity: 71, pressure: 1015, temp_min: 13.8, temp_max: 21.2 },
      wind: { speed: 5.3, deg: 278 },
      visibility: 10000,
    },
    forecast: { list, city: { name: 'San Francisco' } },
    air: { list: [{ main: { aqi: 2 }, components: { pm2_5: 7.8, no2: 11.2, o3: 84.6 } }] },
    uv: { value: 3.8 },
  }
}

// ─── Chart shared config ─────────────────────────────────────────────────────

const CHART_OPTS_BASE = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 600, easing: 'easeOutQuart' as const },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: 'rgba(6, 11, 26, 0.95)',
      borderColor: 'rgba(6, 182, 212, 0.25)',
      borderWidth: 1,
      titleColor: '#94a3b8',
      bodyColor: '#e2e8f0',
      padding: 12,
      cornerRadius: 10,
    },
  },
  scales: {
    x: {
      grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
      ticks: { color: '#475569', font: { size: 11, family: 'Jost' } },
    },
    y: {
      grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
      ticks: { color: '#475569', font: { size: 11, family: 'Jost' } },
    },
  },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function windDir(deg: number) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round(deg / 45) % 8]
}

function fmtTime(unix: number) {
  return new Date(unix * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(dateStr: string) {
  const d = new Date(dateStr)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  const tom = new Date(today)
  tom.setDate(today.getDate() + 1)
  if (d.toDateString() === tom.toDateString()) return 'Tmrw'
  return d.toLocaleDateString('en-US', { weekday: 'short' })
}

function dewPoint(temp: number, humidity: number) {
  // Magnus formula approximation
  const a = 17.27
  const b = 237.7
  const alpha = ((a * temp) / (b + temp)) + Math.log(humidity / 100)
  return +((b * alpha) / (a - alpha)).toFixed(1)
}

function heroGradient(main: string) {
  const map: Record<string, string> = {
    Clear: 'radial-gradient(ellipse at top right, rgba(245,158,11,0.18) 0%, rgba(251,191,36,0.06) 40%, transparent 70%)',
    Rain: 'radial-gradient(ellipse at top right, rgba(59,130,246,0.2) 0%, rgba(99,102,241,0.07) 40%, transparent 70%)',
    Drizzle: 'radial-gradient(ellipse at top right, rgba(96,165,250,0.18) 0%, rgba(59,130,246,0.06) 40%, transparent 70%)',
    Thunderstorm: 'radial-gradient(ellipse at top right, rgba(139,92,246,0.22) 0%, rgba(99,102,241,0.08) 40%, transparent 70%)',
    Snow: 'radial-gradient(ellipse at top right, rgba(186,230,253,0.18) 0%, rgba(147,210,250,0.06) 40%, transparent 70%)',
    Mist: 'radial-gradient(ellipse at top right, rgba(100,116,139,0.18) 0%, rgba(71,85,105,0.06) 40%, transparent 70%)',
    Clouds: 'radial-gradient(ellipse at top right, rgba(6,182,212,0.12) 0%, rgba(59,130,246,0.05) 40%, transparent 70%)',
  }
  return map[main] ?? map.Clouds
}

const AQI_LABELS = ['Good', 'Fair', 'Moderate', 'Poor', 'Very Poor']
const AQI_COLORS = ['#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444']

// ─── Animated counter hook ────────────────────────────────────────────────────

function useCountUp(target: number, duration = 900) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const tick = () => {
      const p = Math.min((Date.now() - start) / duration, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setVal(Math.round(eased * target))
      if (p < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [target, duration])
  return val
}

// ─── Live clock hook ──────────────────────────────────────────────────────────

function useLiveClock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return time
}

// ─── Main Component ───────────────────────────────────────────────────────────

function WeatherDashboard() {
  const [city, setCity] = useState('San Francisco')
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [data, setData] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeChart, setActiveChart] = useState<ChartTab>('temperature')
  const [mounted, setMounted] = useState(false)
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'New York', 'London', 'Tokyo',
  ])
  const searchWrap = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clock = useLiveClock()

  useEffect(() => {
    setMounted(true)
    // Load saved recent searches
    try {
      const saved = localStorage.getItem('nimbus-recent')
      if (saved) setRecentSearches(JSON.parse(saved))
    } catch { /* ignore */ }
    fetchWeather('San Francisco')
  }, [])

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (searchWrap.current && !searchWrap.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  const fetchWeather = useCallback(async (cityName: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/weather?city=${encodeURIComponent(cityName)}`)
      const json = await res.json()
      if (json?.current) {
        setData(json)
        setCity(cityName)
      } else {
        setData(buildMockData())
      }
    } catch {
      setData(buildMockData())
    } finally {
      setLoading(false)
    }
  }, [])

  const handleQueryChange = (val: string) => {
    setQuery(val)
    setDropdownOpen(true)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (val.length < 2) { setSuggestions([]); return }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(val)}`)
        const list = await res.json()
        setSuggestions(Array.isArray(list) ? list : [])
      } catch { setSuggestions([]) }
    }, 280)
  }

  const selectCity = (name: string) => {
    setQuery('')
    setSuggestions([])
    setDropdownOpen(false)
    fetchWeather(name)
    setRecentSearches(prev => {
      const updated = [name, ...prev.filter(c => c !== name)].slice(0, 5)
      try { localStorage.setItem('nimbus-recent', JSON.stringify(updated)) } catch { /* ignore */ }
      return updated
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setDropdownOpen(false)
    if (e.key === 'Enter' && query.length > 1) selectCity(query)
  }

  if (loading || !data) return <SkeletonLoader />

  // ── Derived data ────────────────────────────────────────────────
  const { current, forecast, air, uv } = data
  const hourly = forecast.list.slice(0, 8)

  const dailyMap = new Map<string, any[]>()
  forecast.list.forEach((item: any) => {
    const day = item.dt_txt
      ? item.dt_txt.split(' ')[0]
      : new Date(item.dt * 1000).toISOString().split('T')[0]
    if (!dailyMap.has(day)) dailyMap.set(day, [])
    dailyMap.get(day)!.push(item)
  })
  const daily = Array.from(dailyMap.entries())
    .slice(0, 7)
    .map(([date, items]) => ({
      date,
      max: Math.max(...items.map((i: any) => i.main.temp_max ?? i.main.temp)),
      min: Math.min(...items.map((i: any) => i.main.temp_min ?? i.main.temp)),
      weather: items[Math.floor(items.length / 2)].weather[0],
      pop: Math.max(...items.map((i: any) => i.pop ?? 0)),
    }))

  const analyticsSlice = forecast.list.slice(0, 16)
  const analyticsLabels = analyticsSlice.map((item: any) => {
    const d = new Date(item.dt * 1000)
    return `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}h`
  })

  const aqi = air?.list?.[0]?.main?.aqi ?? 1
  const uvVal = uv?.value ?? 0
  const dewPt = dewPoint(current.main.temp, current.main.humidity)
  const rainChance = Math.round((forecast.list[0]?.pop ?? 0) * 100)

  const chartMeta: Record<ChartTab, { type: 'line' | 'bar'; data: any; color: string }> = {
    temperature: {
      type: 'line',
      color: '#06b6d4',
      data: {
        labels: analyticsLabels,
        datasets: [{
          label: 'Temp °C',
          data: analyticsSlice.map((i: any) => +i.main.temp.toFixed(1)),
          borderColor: '#06b6d4',
          backgroundColor: 'rgba(6,182,212,0.12)',
          fill: true, tension: 0.42,
          pointBackgroundColor: '#06b6d4', pointRadius: 4, pointHoverRadius: 7,
          borderWidth: 2,
        }],
      },
    },
    humidity: {
      type: 'line',
      color: '#8b5cf6',
      data: {
        labels: analyticsLabels,
        datasets: [{
          label: 'Humidity %',
          data: analyticsSlice.map((i: any) => i.main.humidity),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139,92,246,0.12)',
          fill: true, tension: 0.42,
          pointBackgroundColor: '#8b5cf6', pointRadius: 4, pointHoverRadius: 7,
          borderWidth: 2,
        }],
      },
    },
    wind: {
      type: 'bar',
      color: '#10b981',
      data: {
        labels: analyticsLabels,
        datasets: [{
          label: 'Wind m/s',
          data: analyticsSlice.map((i: any) => +i.wind.speed.toFixed(1)),
          backgroundColor: 'rgba(16,185,129,0.5)',
          borderColor: '#10b981',
          borderWidth: 2,
          borderRadius: 5,
        }],
      },
    },
    rain: {
      type: 'bar',
      color: '#3b82f6',
      data: {
        labels: analyticsLabels,
        datasets: [{
          label: 'Rain %',
          data: analyticsSlice.map((i: any) => Math.round((i.pop ?? 0) * 100)),
          backgroundColor: 'rgba(59,130,246,0.5)',
          borderColor: '#3b82f6',
          borderWidth: 2,
          borderRadius: 5,
        }],
      },
    },
  }

  return (
    <div className="weather-app">
      <div className="bg-orb bg-orb-1" />
      <div className="bg-orb bg-orb-2" />
      <div className="bg-orb bg-orb-3" />

      <div className="content-wrapper">

        {/* ── Header ─────────────────────────────────── */}
        <header className="header anim-in anim-in-1">
          <div className="header-brand">
            <div className="brand-icon">
              <NimbusLogo />
            </div>
            <div>
              <div className="brand-name">Nimbus</div>
              <div className="brand-tagline">Weather Intelligence</div>
            </div>
          </div>

          <div className="search-container" ref={searchWrap}>
            <div className="search-bar">
              <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                className="search-input"
                placeholder="Search city…"
                value={query}
                onChange={e => handleQueryChange(e.target.value)}
                onFocus={() => setDropdownOpen(true)}
                onKeyDown={handleKeyDown}
                aria-label="Search weather by city"
              />
              {query && (
                <button
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', padding: 0 }}
                  onClick={() => { setQuery(''); setSuggestions([]); }}
                  aria-label="Clear search"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="search-dropdown" role="listbox">
                {query.length < 2 && recentSearches.length > 0 && (
                  <>
                    <div className="search-section-label">Recent</div>
                    {recentSearches.map(c => (
                      <div key={c} className="search-item" role="option" onClick={() => selectCity(c)}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                        </svg>
                        {c}
                      </div>
                    ))}
                  </>
                )}
                {suggestions.length > 0 && (
                  <>
                    <div className="search-section-label">Suggestions</div>
                    {suggestions.map((r, i) => {
                      const label = [r.name, r.state, r.country].filter(Boolean).join(', ')
                      return (
                        <div key={i} className="search-item" role="option" onClick={() => selectCity(label)}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          {label}
                        </div>
                      )
                    })}
                  </>
                )}
                {query.length >= 2 && suggestions.length === 0 && (
                  <div className="search-empty">No cities found for "{query}"</div>
                )}
              </div>
            )}
          </div>

          <div className="header-right">
            <div className="header-time">
              {clock.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="header-date">
              {clock.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          </div>
        </header>

        {/* ── Current Weather Hero ────────────────────── */}
        <section className="hero-grid anim-in anim-in-2">
          <div className="current-weather-card glass-card">
            <div className="hero-condition-bg" style={{ background: heroGradient(current.weather[0].main) }} />
            <div className="hero-shimmer" />

            <div className="hero-main">
              <div className="location-row">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                {current.name}, {current.sys.country}
              </div>

              <AnimatedTemp value={Math.round(current.main.temp)} />

              <div className="condition-text">{current.weather[0].description}</div>
              <div className="temp-range">
                <span className="temp-high">H: {Math.round(current.main.temp_max)}°</span>
                <div className="temp-divider" />
                <span className="temp-low">L: {Math.round(current.main.temp_min)}°</span>
              </div>
              <div className="feels-like">
                Feels like <strong>{Math.round(current.main.feels_like)}°C</strong>
              </div>
            </div>

            <div className="hero-side">
              <img
                className="weather-icon-xl"
                src={`https://openweathermap.org/img/wn/${current.weather[0].icon}@4x.png`}
                alt={current.weather[0].description}
              />
            </div>
          </div>

          {/* Quick stats column */}
          <div className="quick-stats-col">
            {[
              {
                icon: <HumidityIcon />, label: 'Humidity',
                value: `${current.main.humidity}%`,
                accent: 'rgba(6,182,212,0.15)',
              },
              {
                icon: <WindIcon />, label: 'Wind',
                value: `${current.wind.speed.toFixed(1)} m/s ${windDir(current.wind.deg)}`,
                accent: 'rgba(59,130,246,0.15)',
              },
              {
                icon: <VisibilityIcon />, label: 'Visibility',
                value: `${(current.visibility / 1000).toFixed(1)} km`,
                accent: 'rgba(139,92,246,0.15)',
              },
              {
                icon: <PressureIcon />, label: 'Pressure',
                value: `${current.main.pressure} hPa`,
                accent: 'rgba(16,185,129,0.15)',
              },
            ].map(s => (
              <div key={s.label} className="quick-stat-card glass-card">
                <div className="stat-icon-wrap" style={{ background: s.accent }}>{s.icon}</div>
                <div className="stat-info">
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value">{s.value}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Hourly Forecast ─────────────────────────── */}
        <section className="hourly-section anim-in anim-in-3">
          <div className="section-hd">
            <h2 className="section-title">Hourly Forecast</h2>
            <span className="section-badge">Next 24 hours</span>
          </div>

          <div className="hourly-scroll" role="list">
            {hourly.map((item: any, i: number) => {
              const d = new Date(item.dt * 1000)
              const isNow = i === 0
              return (
                <div key={i} className={`hourly-card glass-card${isNow ? ' is-now' : ''}`} role="listitem">
                  <div className={`hourly-time${isNow ? ' now' : ''}`}>{isNow ? 'Now' : `${d.getHours()}:00`}</div>
                  <img className="hourly-icon-img" src={`https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png`} alt={item.weather[0].description} />
                  <div className="hourly-temp">{Math.round(item.main.temp)}°</div>
                  {(item.pop ?? 0) > 0.05 && (
                    <div className="hourly-rain">{Math.round((item.pop ?? 0) * 100)}%</div>
                  )}
                </div>
              )
            })}
          </div>

          {mounted && (
            <div className="hourly-chart-wrap glass-card">
              <Line
                data={{
                  labels: hourly.map((item: any, i: number) => {
                    if (i === 0) return 'Now'
                    const d = new Date(item.dt * 1000)
                    return `${d.getHours()}:00`
                  }),
                  datasets: [{
                    data: hourly.map((i: any) => +i.main.temp.toFixed(1)),
                    borderColor: '#06b6d4',
                    backgroundColor: 'rgba(6,182,212,0.13)',
                    fill: true, tension: 0.45,
                    pointBackgroundColor: '#06b6d4',
                    pointBorderColor: 'rgba(6,182,212,0.4)',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    borderWidth: 2,
                  }],
                }}
                options={{
                  ...CHART_OPTS_BASE,
                  plugins: {
                    ...CHART_OPTS_BASE.plugins,
                    tooltip: {
                      ...CHART_OPTS_BASE.plugins.tooltip,
                      callbacks: { label: (ctx: any) => ` ${ctx.raw}°C` },
                    },
                  },
                } as any}
              />
            </div>
          )}
        </section>

        {/* ── Main 2-col Grid ─────────────────────────── */}
        <div className="main-grid anim-in anim-in-4">

          {/* 7-Day Forecast */}
          <div className="weekly-card glass-card">
            <div className="section-hd">
              <h2 className="section-title">7-Day Forecast</h2>
            </div>
            <div className="weekly-list" role="list">
              {daily.map((d, i) => (
                <div key={i} className="weekly-row" role="listitem">
                  <span className="weekly-day">{dayLabel(d.date)}</span>
                  <img className="weekly-icon-img" src={`https://openweathermap.org/img/wn/${d.weather.icon}@2x.png`} alt={d.weather.description} />
                  <span className="weekly-cond">{d.weather.main}</span>
                  <div className="weekly-temps">
                    <span className="weekly-hi">{Math.round(d.max)}°</span>
                    <div className="temp-range-bar">
                      <div className="temp-range-fill" style={{ width: '100%' }} />
                    </div>
                    <span className="weekly-lo">{Math.round(d.min)}°</span>
                  </div>
                  {d.pop > 0.1 && <span className="weekly-pop-badge">{Math.round(d.pop * 100)}%</span>}
                </div>
              ))}
            </div>
          </div>

          {/* Analytics */}
          <div className="analytics-card glass-card">
            <div className="section-hd">
              <h2 className="section-title">Weather Analytics</h2>
              <div className="chart-tabs" role="tablist">
                {(['temperature', 'humidity', 'wind', 'rain'] as ChartTab[]).map(tab => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={activeChart === tab}
                    className={`chart-tab${activeChart === tab ? ' active' : ''}`}
                    onClick={() => setActiveChart(tab)}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {mounted && (
              <div className="chart-wrap">
                {chartMeta[activeChart].type === 'line'
                  ? <Line data={chartMeta[activeChart].data} options={CHART_OPTS_BASE as any} />
                  : <Bar data={chartMeta[activeChart].data} options={CHART_OPTS_BASE as any} />
                }
              </div>
            )}
          </div>
        </div>

        {/* ── Weather Metrics ─────────────────────────── */}
        <section className="metrics-section anim-in anim-in-5">
          <div className="section-hd">
            <h2 className="section-title">Weather Details</h2>
          </div>
          <div className="metrics-grid">

            {/* UV Index */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: 'rgba(245,158,11,0.15)' }}><SunIcon color="#f59e0b" /></div>
              <div className="metric-body">
                <div className="metric-lbl">UV Index</div>
                <div className="metric-val">{uvVal.toFixed(1)}</div>
                <div className="metric-sub">{uvVal < 3 ? 'Low' : uvVal < 6 ? 'Moderate' : uvVal < 8 ? 'High' : 'Very High'}</div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.min(uvVal / 11 * 100, 100)}%`, background: 'linear-gradient(to right, #10b981, #f59e0b, #ef4444)' }} />
                </div>
              </div>
            </div>

            {/* Sunrise */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: 'rgba(251,191,36,0.15)' }}><SunriseIcon /></div>
              <div className="metric-body">
                <div className="metric-lbl">Sunrise</div>
                <div className="metric-val" style={{ fontSize: 22 }}>{fmtTime(current.sys.sunrise)}</div>
                <div className="metric-sub">Golden hour</div>
              </div>
            </div>

            {/* Sunset */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: 'rgba(249,115,22,0.15)' }}><SunsetIcon /></div>
              <div className="metric-body">
                <div className="metric-lbl">Sunset</div>
                <div className="metric-val" style={{ fontSize: 22 }}>{fmtTime(current.sys.sunset)}</div>
                <div className="metric-sub">Blue hour follows</div>
              </div>
            </div>

            {/* Air Quality */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: `${AQI_COLORS[aqi - 1]}22` }}>
                <AirIcon color={AQI_COLORS[aqi - 1]} />
              </div>
              <div className="metric-body">
                <div className="metric-lbl">Air Quality</div>
                <div className="metric-val" style={{ fontSize: 22, color: AQI_COLORS[aqi - 1] }}>{AQI_LABELS[aqi - 1]}</div>
                <div className="metric-sub">AQI level {aqi}/5</div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(aqi / 5) * 100}%`, background: AQI_COLORS[aqi - 1] }} />
                </div>
              </div>
            </div>

            {/* Dew Point */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: 'rgba(6,182,212,0.15)' }}><DropIcon color="#06b6d4" /></div>
              <div className="metric-body">
                <div className="metric-lbl">Dew Point</div>
                <div className="metric-val">{dewPt}°</div>
                <div className="metric-sub">{dewPt > 15 ? 'Uncomfortable' : dewPt > 10 ? 'Comfortable' : 'Dry'}</div>
              </div>
            </div>

            {/* Rain Chance */}
            <div className="metric-card glass-card">
              <div className="metric-icon-wrap" style={{ background: 'rgba(59,130,246,0.15)' }}><RainIcon color="#3b82f6" /></div>
              <div className="metric-body">
                <div className="metric-lbl">Rain Chance</div>
                <div className="metric-val">{rainChance}%</div>
                <div className="metric-sub">{rainChance > 70 ? 'Bring an umbrella' : rainChance > 30 ? 'Possible showers' : 'Unlikely'}</div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${rainChance}%`, background: 'linear-gradient(to right, #3b82f6, #06b6d4)' }} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Map ────────────────────────────────────── */}
        <section className="map-section anim-in anim-in-6">
          <div className="section-hd">
            <h2 className="section-title">Location</h2>
            <span className="section-badge">{current.coord.lat.toFixed(4)}°, {current.coord.lon.toFixed(4)}°</span>
          </div>
          <div className="map-wrap glass-card">
            <iframe
              title={`Map of ${current.name}`}
              className="map-iframe"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${current.coord.lon - 0.25},${current.coord.lat - 0.25},${current.coord.lon + 0.25},${current.coord.lat + 0.25}&layer=mapnik&marker=${current.coord.lat},${current.coord.lon}`}
              loading="lazy"
            />
            <div className="map-info-pill">
              <div className="map-city-name">{current.name}, {current.sys.country}</div>
              <div className="map-coords-text">{current.coord.lat.toFixed(4)}° N &nbsp; {Math.abs(current.coord.lon).toFixed(4)}°{current.coord.lon >= 0 ? ' E' : ' W'}</div>
            </div>
            <div className="map-overlay-pulse">
              <div className="pulse-dot" />
              Live
            </div>
          </div>
        </section>

      </div>
    </div>
  )
}

// ─── Animated temperature display ────────────────────────────────────────────

function AnimatedTemp({ value }: { value: number }) {
  const display = useCountUp(value)
  return (
    <div className="temp-display">
      <span className="temp-number">{display}</span>
      <span className="temp-unit">°C</span>
    </div>
  )
}

// ─── Skeleton loader ─────────────────────────────────────────────────────────

function SkeletonLoader() {
  return (
    <div className="weather-app">
      <div className="bg-orb bg-orb-1" />
      <div className="bg-orb bg-orb-2" />
      <div className="skeleton-shell content-wrapper">

        {/* Header skeleton */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 32 }}>
          <div className="sk" style={{ width: 180, height: 42 }} />
          <div className="sk" style={{ flex: 1, maxWidth: 420, height: 48 }} />
          <div className="sk" style={{ width: 140, height: 42, marginLeft: 'auto' }} />
        </div>

        {/* Hero skeleton */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16, marginBottom: 24 }}>
          <div className="sk" style={{ height: 240, borderRadius: 20 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[0,1,2,3].map(i => <div key={i} className="sk" style={{ height: 70, borderRadius: 20 }} />)}
          </div>
        </div>

        {/* Hourly skeleton */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 24, overflow: 'hidden' }}>
          {[0,1,2,3,4,5,6,7].map(i => <div key={i} className="sk" style={{ minWidth: 84, height: 140, borderRadius: 20 }} />)}
        </div>

        {/* Chart skeleton */}
        <div className="sk" style={{ height: 188, borderRadius: 20, marginBottom: 24 }} />
      </div>
    </div>
  )
}

// ─── SVG Icon components ──────────────────────────────────────────────────────

function NimbusLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="nimbus-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#06b6d4" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <path d="M3 15a4 4 0 0 0 4 4h9a5 5 0 0 0 1.8-9.65A7 7 0 1 0 3 15z" fill="url(#nimbus-grad)" opacity="0.9" />
    </svg>
  )
}

function HumidityIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" strokeWidth="2" strokeLinecap="round">
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
    </svg>
  )
}

function WindIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round">
      <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
    </svg>
  )
}

function VisibilityIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function PressureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  )
}

function SunIcon({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  )
}

function SunriseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 18a5 5 0 0 0-10 0" />
      <line x1="12" y1="2" x2="12" y2="9" />
      <line x1="4.22" y1="10.22" x2="5.64" y2="11.64" />
      <line x1="1" y1="18" x2="3" y2="18" />
      <line x1="21" y1="18" x2="23" y2="18" />
      <line x1="18.36" y1="11.64" x2="19.78" y2="10.22" />
      <line x1="23" y1="22" x2="1" y2="22" />
      <polyline points="8 6 12 2 16 6" />
    </svg>
  )
}

function SunsetIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 18a5 5 0 0 0-10 0" />
      <line x1="12" y1="9" x2="12" y2="2" />
      <line x1="4.22" y1="10.22" x2="5.64" y2="11.64" />
      <line x1="1" y1="18" x2="3" y2="18" />
      <line x1="21" y1="18" x2="23" y2="18" />
      <line x1="18.36" y1="11.64" x2="19.78" y2="10.22" />
      <line x1="23" y1="22" x2="1" y2="22" />
      <polyline points="16 5 12 9 8 5" />
    </svg>
  )
}

function AirIcon({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      <path d="M7 12a5 5 0 0 1 5-5 5 5 0 0 1 5 5" />
    </svg>
  )
}

function DropIcon({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
    </svg>
  )
}

function RainIcon({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
      <line x1="8" y1="19" x2="8" y2="21" />
      <line x1="8" y1="13" x2="8" y2="15" />
      <line x1="16" y1="19" x2="16" y2="21" />
      <line x1="16" y1="13" x2="16" y2="15" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="12" y1="15" x2="12" y2="17" />
      <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" />
    </svg>
  )
}
