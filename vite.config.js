import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const API_ROUTES = {
  '/api/auth/login': 'api/auth/login.js',
  '/api/auth/logout': 'api/auth/logout.js',
  '/api/auth/me': 'api/auth/me.js',
  '/api/access/verify': 'api/access/verify.js',
  '/api/tokens': 'api/tokens.js',
  '/api/vehicles': 'api/vehicles.js',
  '/api/vehicles/pdf': 'api/vehicles/pdf.js',
}

async function readJsonBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined

  const chunks = []
  let totalSize = 0
  const maxBodyBytes = 10 * 1024 * 1024
  for await (const chunk of req) {
    totalSize += chunk.length
    if (totalSize > maxBodyBytes) {
      throw new Error('Request body too large')
    }
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}

  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function attachResponseHelpers(res) {
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (data) => {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
    }
    res.end(JSON.stringify(data))
    return res
  }
  res.send = (body) => {
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
    return res
  }
  return res
}

function createApiMiddleware(loadHandler) {
  return async (req, res, next) => {
    const url = new URL(req.url || '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) {
      return next()
    }

    const relativeTarget = API_ROUTES[url.pathname]
    if (!relativeTarget) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'API route not found' }))
      return
    }

    try {
      req.query = Object.fromEntries(url.searchParams.entries())
      req.body = await readJsonBody(req)
      attachResponseHelpers(res)

      const absolutePath = path.resolve(process.cwd(), relativeTarget)
      const handler = await loadHandler(absolutePath)
      await handler(req, res)
    } catch (error) {
      console.error('Local API error:', error)
      if (!res.writableEnded) {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: 'Internal server error' }))
      }
    }
  }
}

function localApiPlugin() {
  return {
    name: 'dex-local-api',
    configureServer(server) {
      server.middlewares.use(
        createApiMiddleware(async (filePath) => {
          const mod = await server.ssrLoadModule(filePath)
          return mod.default
        })
      )
    },
    configurePreviewServer(server) {
      server.middlewares.use(
        createApiMiddleware(async (filePath) => {
          const mod = await import(pathToFileURL(filePath).href)
          return mod.default
        })
      )
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }

  return {
    plugins: [tailwindcss(), localApiPlugin()],
  }
})
