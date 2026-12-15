import { createVehicle, deleteVehicle, getActiveSession, listVehicles, updateVehiclePdf } from './_lib/data.js'

const MAX_PDF_BASE64_LENGTH = 4_300_000 // ~3 MB file PDF (batas body Vercel 4.5 MB)

export default async function handler(request, response) {
  const session = await getActiveSession(request)
  if (!session) {
    return response.status(401).json({ error: 'Silakan buka melalui link akses pembeli atau login Admin' })
  }

  try {
    if (request.method === 'GET') {
      const vehicles = await listVehicles()
      return response.status(200).json(vehicles)
    }

    if (session.role !== 'admin') {
      return response.status(403).json({ error: 'Hanya Admin yang dapat mengubah data kendaraan' })
    }

    if (request.method === 'POST') {
      const { year, make, model, engine, ecu, file, pdfBase64 } = request.body || {}
      const numericYear = Number(year)
      if (!Number.isInteger(numericYear) || numericYear < 1970 || numericYear > 2100) {
        return response.status(400).json({ error: 'Tahun kendaraan tidak valid' })
      }
      if (!make || !model || !engine || !ecu) {
        return response.status(400).json({ error: 'Manufactur, jenis mobil, nomor mesin, dan ECU wajib diisi' })
      }
      if (pdfBase64 && String(pdfBase64).length > MAX_PDF_BASE64_LENGTH) {
        return response.status(413).json({ error: 'Ukuran file PDF terlalu besar (maksimal 3 MB)' })
      }

      const created = await createVehicle({
        year: numericYear,
        make,
        model,
        engine,
        ecu,
        file,
        pdfBase64,
      })
      return response.status(201).json(created)
    }

    if (request.method === 'PATCH') {
      const { id, file, pdfBase64 } = request.body || {}
      if (!id || !pdfBase64) {
        return response.status(400).json({ error: 'ID kendaraan dan file PDF wajib dikirim' })
      }
      if (String(pdfBase64).length > MAX_PDF_BASE64_LENGTH) {
        return response.status(413).json({ error: 'Ukuran file PDF terlalu besar (maksimal 3 MB)' })
      }

      const updated = await updateVehiclePdf({ id, file, pdfBase64 })
      if (!updated) {
        return response.status(404).json({ error: 'Data kendaraan tidak ditemukan' })
      }
      return response.status(200).json(updated)
    }

    if (request.method === 'DELETE') {
      const id = request.query?.id || request.body?.id
      const removed = await deleteVehicle(id)
      if (!removed) {
        return response.status(404).json({ error: 'Data kendaraan tidak ditemukan' })
      }
      return response.status(200).json({ ok: true })
    }

    response.setHeader('Allow', 'GET, POST, PATCH, DELETE')
    return response.status(405).json({ error: 'Method not allowed' })
  } catch (error) {
    console.error('Vehicles API failed:', error)
    return response.status(500).json({ error: 'Gagal memproses data kendaraan' })
  }
}
