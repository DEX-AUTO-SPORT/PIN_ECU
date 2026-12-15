import { getActiveSession, getVehiclePdf } from '../_lib/data.js'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const session = await getActiveSession(request)
  if (!session) {
    return response.status(401).json({ error: 'Akses ditolak' })
  }

  try {
    const id = request.query?.id
    const pdf = await getVehiclePdf(id)
    if (!pdf) {
      return response.status(404).json({ error: 'File PDF untuk kendaraan ini belum tersedia' })
    }

    response.setHeader('Content-Type', 'application/pdf')
    response.setHeader('Content-Disposition', 'inline')
    response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.statusCode = 200
    return response.end(pdf.buffer)
  } catch (error) {
    console.error('Failed to stream PDF:', error)
    return response.status(500).json({ error: 'Gagal memuat dokumen PDF' })
  }
}
