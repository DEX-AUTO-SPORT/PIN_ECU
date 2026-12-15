import { createSessionToken, setSessionCookie } from '../_lib/auth.js'
import { isDatabaseConfigured, verifyAndBindBuyerToken } from '../_lib/data.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const { code, deviceId, deviceLabel } = request.body || {}
  if (!code || !deviceId) {
    return response.status(400).json({ error: 'Kode akses dan identitas perangkat wajib dikirim' })
  }

  try {
    const result = await verifyAndBindBuyerToken({ code, deviceId, deviceLabel })
    if (!result.ok) {
      return response.status(result.status).json({ error: result.error })
    }

    const sessionUser = {
      role: 'buyer',
      name: result.token.buyerName,
      tokenCode: result.token.code,
      deviceId: String(deviceId).trim(),
    }
    const sessionToken = createSessionToken(sessionUser)
    setSessionCookie(request, response, sessionToken)

    return response.status(200).json({
      user: sessionUser,
      mode: isDatabaseConfigured() ? 'neon' : 'local',
    })
  } catch (error) {
    console.error('Buyer token verification failed:', error)
    return response.status(500).json({ error: 'Gagal memverifikasi link akses' })
  }
}
