import crypto from 'node:crypto'

const SESSION_COOKIE_NAME = 'dex_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 hari

function getSessionSecret() {
  return process.env.AUTH_SECRET || 'dex-pin-ecu-local-dev-secret'
}

export function parseCookies(request) {
  const header = request.headers?.cookie || ''
  const cookies = {}

  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const rawValue = part.slice(idx + 1).trim()
    if (!key) continue
    try {
      cookies[key] = decodeURIComponent(rawValue)
    } catch {
      cookies[key] = rawValue
    }
  }

  return cookies
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false
  const [salt, expectedHex] = storedHash.split(':')
  if (!salt || !expectedHex) return false

  const actual = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(expectedHex, 'hex')
  if (actual.length !== expected.length) return false

  return crypto.timingSafeEqual(actual, expected)
}

function sign(payloadBase64) {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadBase64)
    .digest('base64url')
}

export function createSessionToken(sessionData) {
  const payload = {
    ...sessionData,
    exp: Date.now() + SESSION_TTL_MS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = sign(encoded)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encoded, providedSig] = parts
  const expectedSig = sign(encoded)

  const providedBuf = Buffer.from(providedSig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (providedBuf.length !== expectedBuf.length) return null
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (!payload?.role || !payload?.exp || payload.exp < Date.now()) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export function getRawSession(request) {
  const cookies = parseCookies(request)
  return verifySessionToken(cookies[SESSION_COOKIE_NAME])
}

function isSecureRequest(request) {
  const forwardedProto = request.headers?.['x-forwarded-proto']
  return forwardedProto === 'https' || Boolean(request.socket?.encrypted)
}

export function setSessionCookie(request, response, token) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ]
  if (isSecureRequest(request)) {
    parts.push('Secure')
  }
  response.setHeader('Set-Cookie', parts.join('; '))
}

export function clearSessionCookie(request, response) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isSecureRequest(request)) {
    parts.push('Secure')
  }
  response.setHeader('Set-Cookie', parts.join('; '))
}
