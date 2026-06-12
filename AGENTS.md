# Nimbus — Architecture Reference

This document is written for AI agents and developers picking up this codebase. It describes the architecture, conventions, and non-obvious decisions.

## Project Overview

**Nimbus** is a premium weather dashboard built with TanStack Start (SSR React), Tailwind CSS v4, and Chart.js. It connects to the OpenWeatherMap API via server-side proxy routes, keeping the API key secure. If no key is configured, a realistic mock dataset is used so the UI always renders.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | TanStack Start (SSR React) |
| Styling | Tailwind CSS v4 + custom CSS (glassmorphism, animations) |
| Charts | Chart.js + react-chartjs-2 |
| Icons | Hand-crafted inline SVGs |
| Fonts | Oxanium (display) + Jost (body) — Google Fonts |
| Weather data | OpenWeatherMap REST API |
| Hosting | Netlify |

## Key Files

| File | Purpose |
|---|---|
| `src/routes/__root.tsx` | HTML shell. Loads Google Fonts via `head.links`. Sets global meta tags. |
| `src/routes/index.tsx` | Full dashboard UI. All sub-components are co-located for locality. |
| `src/routes/api/weather.ts` | Server route `GET /api/weather?city=…`. Proxies OpenWeatherMap: `data/2.5/weather`, `data/2.5/forecast`, `data/2.5/air_pollution`, `data/2.5/uvi`. Returns `{ current, forecast, air, uv }`. |
| `src/routes/api/search.ts` | Server route `GET /api/search?q=…`. Proxies `geo/1.0/direct` geocoding. Returns city suggestion array. |
| `src/styles.css` | All custom CSS. Uses `@import "tailwindcss"` (v4 syntax). CSS custom properties on `:root` are the design token source. |
| `vite.config.ts` | Vite + TanStack Start + Tailwind v4 + Netlify adapter. Plugin order matters — do not reorder. |

## Design System

- **Palette**: `#060c1a` (base) · `#06b6d4` (cyan) · `#3b82f6` (blue) · `#8b5cf6` (purple) · `#10b981` (green)
- **Glassmorphism**: `.glass-card` — `backdrop-filter: blur(24px)`, semi-transparent bg, 1px border
- **Fonts**: `--font-display` = Oxanium (headings, numbers, brand); `--font-body` = Jost
- **Entry animation**: `.anim-in` + `.anim-in-N` delay classes (CSS `page-rise` keyframe, staggered)
- **Ambient background**: Three fixed `.bg-orb` divs with animated radial gradients

## State Management

All state lives in `WeatherDashboard` (React hooks, no external library).

| State | Purpose |
|---|---|
| `data: WeatherData \| null` | Processed API response |
| `loading: boolean` | Gates skeleton loader |
| `city: string` | Currently displayed city name |
| `query: string` | Search input value |
| `suggestions: any[]` | Geocoding results from `/api/search` |
| `activeChart: ChartTab` | Active analytics chart tab |
| `recentSearches: string[]` | Persisted to localStorage key `nimbus-recent` |
| `mounted: boolean` | Guards Chart.js renders (SSR safety — never render charts on server) |

## Data Flow

```
User types → handleQueryChange → debounced /api/search → setSuggestions
User selects city → selectCity → /api/weather → setData, persist recent

weatherData → derived:
  hourly     = forecast.list.slice(0, 8)
  daily      = forecast.list grouped by dt_txt date prefix (7 days)
  analytics  = forecast.list.slice(0, 16)
```

## API Proxy Pattern

Server routes keep `OPENWEATHERMAP_API_KEY` server-side. Client never sees the key. On missing key, routes return a specific error; client calls `buildMockData()` as fallback.

## Mock Data

`buildMockData()` generates a 40-item forecast list with realistic diurnal temperature cycles using `Date.now()`. Runs client-side, so data always appears current.

## Chart.js

Registered once at module level. All charts share `CHART_OPTS_BASE` for dark-theme consistency. Only rendered when `mounted === true` (SSR guard).

## Responsive Breakpoints

| Max-width | Change |
|---|---|
| 1100px | Main grid → 1 col; metrics → 2 col |
| 820px | Hero → 1 col; quick stats → horizontal row |
| 640px | Padding reduced; header time/date hidden |
| 420px | Metrics → 1 col |

## Adding Features

- **New API field** → add fetch in `src/routes/api/weather.ts`, update `WeatherData` interface in `index.tsx`
- **New metric card** → add to the `metrics-grid` section using `metric-card glass-card` pattern
- **New chart** → add entry to `chartMeta` object and a `<button>` in `chart-tabs`
- **New server endpoint** → create `src/routes/api/<name>.ts` following `weather.ts` pattern

## Conventions

- Inline SVG icons only — no icon library, no external image requests
- CSS custom properties for all colors — never hardcode hex in JSX
- `glass-card` + hover for all cards — never use light backgrounds
- Comments only for non-obvious decisions (never describe what the code does)
