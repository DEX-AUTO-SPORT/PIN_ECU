import { neon } from '@neondatabase/serverless'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  if (!process.env.DATABASE_URL) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured' })
  }

  try {
    const sql = neon(process.env.DATABASE_URL)
    const vehicles = await sql`
      SELECT year, make, model, engine, ecu, file
      FROM vehicles
      ORDER BY year DESC, make ASC, model ASC
    `
    return response.status(200).json(vehicles)
  } catch (error) {
    console.error('Failed to load vehicles from Neon:', error)
    return response.status(500).json({ error: 'Failed to load vehicle data' })
  }
}
