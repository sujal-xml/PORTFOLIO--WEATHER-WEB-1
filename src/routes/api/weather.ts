import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/weather')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const city = url.searchParams.get('city') || 'San Francisco'
        const apiKey = process.env.OPENWEATHERMAP_API_KEY

        if (!apiKey) {
          return Response.json({ error: 'API_KEY_MISSING' }, { status: 503 })
        }

        try {
          const [currentRes, forecastRes] = await Promise.all([
            fetch(
              `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`,
            ),
            fetch(
              `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`,
            ),
          ])

          if (!currentRes.ok) {
            const errBody = await currentRes.json().catch(() => ({}))
            return Response.json(
              { error: errBody.message || 'City not found' },
              { status: currentRes.status },
            )
          }

          const current = await currentRes.json()
          const forecast = forecastRes.ok ? await forecastRes.json() : { list: [], city: {} }

          const [airRes, uvRes] = await Promise.all([
            fetch(
              `https://api.openweathermap.org/data/2.5/air_pollution?lat=${current.coord.lat}&lon=${current.coord.lon}&appid=${apiKey}`,
            ),
            fetch(
              `https://api.openweathermap.org/data/2.5/uvi?lat=${current.coord.lat}&lon=${current.coord.lon}&appid=${apiKey}`,
            ),
          ])

          const air = airRes.ok ? await airRes.json() : null
          const uv = uvRes.ok ? await uvRes.json() : null

          return Response.json({ current, forecast, air, uv })
        } catch {
          return Response.json({ error: 'Failed to fetch weather data' }, { status: 500 })
        }
      },
    },
  },
})
