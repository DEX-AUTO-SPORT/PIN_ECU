import { createBuyerToken, getActiveSession, listBuyerTokens, updateBuyerToken } from './_lib/data.js'

export default async function handler(request, response) {
  const session = await getActiveSession(request)
  if (!session || session.role !== 'admin') {
    return response.status(403).json({ error: 'Hanya Admin yang dapat mengelola link pembeli' })
  }

  try {
    if (request.method === 'GET') {
      const tokens = await listBuyerTokens()
      return response.status(200).json(tokens)
    }

    if (request.method === 'POST') {
      const { buyerName, note, maxDevices, validDays } = request.body || {}
      if (!buyerName || !String(buyerName).trim()) {
        return response.status(400).json({ error: 'Nama pembeli wajib diisi' })
      }
      const created = await createBuyerToken({ buyerName, note, maxDevices, validDays })
      return response.status(201).json(created)
    }

    if (request.method === 'PATCH') {
      const { code, action } = request.body || {}
      if (!code || !['toggle', 'reset_devices'].includes(action)) {
        return response.status(400).json({ error: 'Parameter update token tidak valid' })
      }
      const updated = await updateBuyerToken(code, action)
      if (!updated) {
        return response.status(404).json({ error: 'Token tidak ditemukan' })
      }
      return response.status(200).json(updated)
    }

    if (request.method === 'DELETE') {
      const code = request.query?.code || request.body?.code
      if (!code) {
        return response.status(400).json({ error: 'Kode token wajib diisi' })
      }
      const removed = await updateBuyerToken(code, 'delete')
      if (!removed) {
        return response.status(404).json({ error: 'Token tidak ditemukan' })
      }
      return response.status(200).json({ ok: true })
    }

    response.setHeader('Allow', 'GET, POST, PATCH, DELETE')
    return response.status(405).json({ error: 'Method not allowed' })
  } catch (error) {
    console.error('Token management failed:', error)
    return response.status(500).json({ error: 'Gagal memproses data token pembeli' })
  }
}
