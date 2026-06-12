# Nimbus — Premium Weather Intelligence

A production-quality weather dashboard built with TanStack Start, React, Tailwind CSS v4, and Chart.js. Features a deep-navy glassmorphism design system, real-time data from the OpenWeatherMap API, animated charts, and a fully responsive layout.

## Key Features

- **Real-time weather** — current conditions, 8-hour hourly forecast, and 7-day outlook
- **Analytics dashboard** — tabbed interactive charts for temperature, humidity, wind speed, and rain probability
- **Weather metrics** — UV index, sunrise/sunset, air quality index, dew point, and rain chance
- **City search** — debounced autocomplete via OpenWeatherMap Geocoding API with recent searches persisted to localStorage
- **Interactive map** — OpenStreetMap embed with dark filter overlay, coordinates display, and live indicator
- **Demo mode** — if no API key is configured, realistic mock data is shown so the UI is always functional
- **Animated UI** — count-up temperature display, floating weather icon, staggered page entry, ambient gradient orbs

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

## Running Locally

1. Clone the repo and install dependencies:
   ```bash
   npm install
   ```

2. Set your OpenWeatherMap API key (free tier works):
   ```bash
   export OPENWEATHERMAP_API_KEY=your_key_here
   ```
   Get a free key at https://openweathermap.org/api

3. Start the dev server:
   ```bash
   npm run dev
   ```
   Visit http://localhost:3000

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENWEATHERMAP_API_KEY` | Optional | Free tier key from openweathermap.org. Without it, demo mode activates. |

## Project Structure

```
src/
  routes/
    __root.tsx          # HTML shell + font imports
    index.tsx           # Main weather dashboard page
    api/
      weather.ts        # Server route: proxies OpenWeatherMap current + forecast + air + UV
      search.ts         # Server route: proxies OpenWeatherMap Geocoding API
  styles.css            # Global styles, CSS tokens, glassmorphism, animations
```
