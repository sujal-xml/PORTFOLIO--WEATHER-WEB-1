import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/search')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const q = url.searchParams.get('q') || ''
        const apiKey = process.env.OPENWEATHERMAP_API_KEY

        if (!apiKey || q.length < 2) {
          return Response.json([])
        }

        try {
          const res = await fetch(
            `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=6&appid=${apiKey}`,
          )
          const data = res.ok ? await res.json() : []
          return Response.json(Array.isArray(data) ? data : [])
        } catch {
          return Response.json([])
        }
      },
    },
  },
})
