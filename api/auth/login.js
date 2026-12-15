import { createSessionToken, setSessionCookie, verifyPassword } from '../_lib/auth.js'
import { findAdminByUsername, isDatabaseConfigured } from '../_lib/data.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const { username, password } = request.body || {}
  if (!username || !password) {
    return response.status(400).json({ error: 'Username dan password admin wajib diisi' })
  }

  try {
    const admin = await findAdminByUsername(username)
    if (!admin || !verifyPassword(String(password), admin.password_hash)) {
      return response.status(401).json({ error: 'Username atau password admin salah' })
    }

    const sessionUser = {
      role: 'admin',
      username: admin.username,
      name: admin.name,
    }
    const token = createSessionToken(sessionUser)
    setSessionCookie(request, response, token)

    return response.status(200).json({
      user: sessionUser,
      mode: isDatabaseConfigured() ? 'neon' : 'local',
    })
  } catch (error) {
    console.error('Admin login failed:', error)
    return response.status(500).json({ error: 'Gagal memproses login admin' })
  }
}
