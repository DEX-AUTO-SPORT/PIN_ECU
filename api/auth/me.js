import { getActiveSession, isDatabaseConfigured } from '../_lib/data.js'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const session = await getActiveSession(request)
    if (!session) {
      return response.status(401).json({
        error: 'Belum memiliki akses',
        mode: isDatabaseConfigured() ? 'neon' : 'local',
      })
    }

    return response.status(200).json({
      user: session,
      mode: isDatabaseConfigured() ? 'neon' : 'local',
    })
  } catch (error) {
    console.error('Session check failed:', error)
    return response.status(500).json({ error: 'Gagal memeriksa sesi' })
  }
}
