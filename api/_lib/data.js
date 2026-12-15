import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { neon } from '@neondatabase/serverless'
import { getRawSession, hashPassword } from './auth.js'

const STORAGE_DIR = path.resolve(process.cwd(), 'storage')
const PDF_DIR = path.join(STORAGE_DIR, 'pdfs')
const DB_FILE = path.join(STORAGE_DIR, 'db.json')

const SEED_VEHICLES = [
  { id: 1, year: 2022, make: 'Toyota', model: 'Avanza 1.5 G', engine: '2NR-VE', ecu: 'Denso - 89661-BZK70', file: 'Toyota-Avanza-2NR-VE.pdf', hasPdf: false },
  { id: 2, year: 2021, make: 'Honda', model: 'Brio Satya 1.2', engine: 'L12B', ecu: 'Keihin - 37820-5YS', file: 'Honda-Brio-L12B.pdf', hasPdf: false },
  { id: 3, year: 2020, make: 'Mitsubishi', model: 'Xpander 1.5', engine: '4A91', ecu: 'Mitsubishi - E6T', file: 'Mitsubishi-Xpander-4A91.pdf', hasPdf: false },
  { id: 4, year: 2019, make: 'Suzuki', model: 'Ertiga 1.5', engine: 'K15B', ecu: 'Denso - 33920-80P', file: 'Suzuki-Ertiga-K15B.pdf', hasPdf: false },
  { id: 5, year: 2018, make: 'Daihatsu', model: 'Terios 1.5', engine: '2NR-VE', ecu: 'Denso - 89560-BZ', file: 'Daihatsu-Terios-2NR-VE.pdf', hasPdf: false },
  { id: 6, year: 2017, make: 'Toyota', model: 'Innova 2.0', engine: '1TR-FE', ecu: 'Denso - 89661-OK', file: 'Toyota-Innova-1TR-FE.pdf', hasPdf: false },
  { id: 7, year: 2016, make: 'Honda', model: 'Mobilio 1.5', engine: 'L15Z1', ecu: 'Keihin - 37820-5RL', file: 'Honda-Mobilio-L15Z1.pdf', hasPdf: false },
  { id: 8, year: 2015, make: 'Nissan', model: 'Grand Livina 1.5', engine: 'HR15DE', ecu: 'Hitachi - MEC', file: 'Nissan-Livina-HR15DE.pdf', hasPdf: false },
]

let schemaReadyPromise = null

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL)
}

async function ensureNeonSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS vehicles (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      year SMALLINT NOT NULL,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      engine TEXT NOT NULL,
      ecu TEXT NOT NULL,
      file TEXT NOT NULL,
      pdf_data TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS pdf_data TEXT`
  await sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `

  await sql`
    CREATE TABLE IF NOT EXISTS buyer_tokens (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      buyer_name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      max_devices SMALLINT NOT NULL DEFAULT 1,
      bound_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      expires_at TIMESTAMPTZ,
      last_accessed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `

  const existingVehicle = await sql`SELECT 1 FROM vehicles LIMIT 1`
  if (existingVehicle.length === 0) {
    for (const v of SEED_VEHICLES) {
      await sql`
        INSERT INTO vehicles (year, make, model, engine, ecu, file)
        VALUES (${v.year}, ${v.make}, ${v.model}, ${v.engine}, ${v.ecu}, ${v.file})
      `
    }
  }

  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase()
  const adminPasswordHash = process.env.ADMIN_PASSWORD
    ? hashPassword(process.env.ADMIN_PASSWORD, 'dex-env-admin-salt')
    : 'dex-admin-salt:5ae713a4c49d3b7c5daf3713afaa9eced7045be4309c37e46bb97e823fb8bedd29a1aeffdc649a5f0a53e85c30fa81bf452b08dda54ecad28d62815743492f71'

  await sql`
    INSERT INTO users (username, name, role, password_hash)
    VALUES (${adminUsername}, 'Admin DEX', 'admin', ${adminPasswordHash})
    ON CONFLICT (username) DO NOTHING
  `
}

async function getNeonSql() {
  const sql = neon(process.env.DATABASE_URL)
  if (!schemaReadyPromise) {
    schemaReadyPromise = ensureNeonSchema(sql).catch((error) => {
      schemaReadyPromise = null
      throw error
    })
  }
  await schemaReadyPromise
  return sql
}

function ensureLocalStore() {
  if (process.env.VERCEL) {
    throw new Error('DATABASE_URL Neon belum dikonfigurasi di Vercel Environment Variables')
  }
  if (!fs.existsSync(PDF_DIR)) {
    fs.mkdirSync(PDF_DIR, { recursive: true })
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      nextVehicleId: SEED_VEHICLES.length + 1,
      vehicles: SEED_VEHICLES,
      buyerTokens: [],
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8')
  }
}

function readLocalStore() {
  ensureLocalStore()
  const raw = fs.readFileSync(DB_FILE, 'utf8')
  return JSON.parse(raw)
}

function writeLocalStore(data) {
  ensureLocalStore()
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8')
}

function sanitizePdfFilename(filename) {
  const base = path.basename(String(filename || 'dokumen.pdf')).replace(/[^a-zA-Z0-9._-]/g, '_')
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`
}

export async function findAdminByUsername(username) {
  const normalized = String(username || '').trim().toLowerCase()
  if (!normalized) return null

  const envUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase()
  const envPassword = process.env.ADMIN_PASSWORD

  if (!isDatabaseConfigured()) {
    if (normalized !== envUsername) return null
    return {
      username: envUsername,
      name: 'Admin DEX',
      role: 'admin',
      password_hash: envPassword
        ? hashPassword(envPassword, 'dex-env-admin-salt')
        : hashPassword('admin123', 'dex-admin-salt'),
    }
  }

  const sql = await getNeonSql()
  const rows = await sql`
    SELECT username, name, role, password_hash
    FROM users
    WHERE LOWER(username) = ${normalized} AND role = 'admin'
    LIMIT 1
  `
  return rows[0] || null
}

export async function listVehicles() {
  if (!isDatabaseConfigured()) {
    if (process.env.VERCEL) {
      return SEED_VEHICLES
    }
    const store = readLocalStore()
    return [...store.vehicles]
      .sort((a, b) => (b.year - a.year) || a.make.localeCompare(b.make) || a.model.localeCompare(b.model))
      .map(({ pdfPath, ...rest }) => rest)
  }

  const sql = await getNeonSql()
  const rows = await sql`
    SELECT id, year, make, model, engine, ecu, file,
           (pdf_data IS NOT NULL AND pdf_data <> '') AS has_pdf
    FROM vehicles
    ORDER BY year DESC, make ASC, model ASC
  `
  return rows.map(row => ({
    id: Number(row.id),
    year: Number(row.year),
    make: row.make,
    model: row.model,
    engine: row.engine,
    ecu: row.ecu,
    file: row.file,
    hasPdf: Boolean(row.has_pdf),
  }))
}

export async function createVehicle({ year, make, model, engine, ecu, file, pdfBase64 }) {
  const cleanYear = Number(year)
  const cleanMake = String(make || '').trim()
  const cleanModel = String(model || '').trim()
  const cleanEngine = String(engine || '').trim()
  const cleanEcu = String(ecu || '').trim()
  const cleanFile = sanitizePdfFilename(file || `${cleanMake}-${cleanModel}-${cleanEngine}.pdf`)
  const hasPdf = Boolean(pdfBase64 && String(pdfBase64).trim().length > 0)

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const id = store.nextVehicleId || (store.vehicles.reduce((m, v) => Math.max(m, Number(v.id) || 0), 0) + 1)
    store.nextVehicleId = id + 1

    let pdfPath = null
    if (hasPdf) {
      const pdfBuffer = Buffer.from(pdfBase64, 'base64')
      const storedFilename = `${id}-${cleanFile}`
      pdfPath = path.join('pdfs', storedFilename)
      fs.writeFileSync(path.join(STORAGE_DIR, pdfPath), pdfBuffer)
    }

    const record = {
      id,
      year: cleanYear,
      make: cleanMake,
      model: cleanModel,
      engine: cleanEngine,
      ecu: cleanEcu,
      file: cleanFile,
      hasPdf,
      pdfPath,
    }
    store.vehicles.push(record)
    writeLocalStore(store)
    const { pdfPath: _ignored, ...safeRecord } = record
    return safeRecord
  }

  const sql = await getNeonSql()
  const rows = await sql`
    INSERT INTO vehicles (year, make, model, engine, ecu, file, pdf_data)
    VALUES (${cleanYear}, ${cleanMake}, ${cleanModel}, ${cleanEngine}, ${cleanEcu}, ${cleanFile}, ${hasPdf ? pdfBase64 : null})
    RETURNING id, year, make, model, engine, ecu, file, (pdf_data IS NOT NULL AND pdf_data <> '') AS has_pdf
  `
  const row = rows[0]
  return {
    id: Number(row.id),
    year: Number(row.year),
    make: row.make,
    model: row.model,
    engine: row.engine,
    ecu: row.ecu,
    file: row.file,
    hasPdf: Boolean(row.has_pdf),
  }
}

export async function deleteVehicle(id) {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) return false

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const index = store.vehicles.findIndex(v => Number(v.id) === numericId)
    if (index === -1) return false

    const [removed] = store.vehicles.splice(index, 1)
    if (removed.pdfPath) {
      const fullPath = path.join(STORAGE_DIR, removed.pdfPath)
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath)
      }
    }
    writeLocalStore(store)
    return true
  }

  const sql = await getNeonSql()
  const rows = await sql`
    DELETE FROM vehicles WHERE id = ${numericId} RETURNING id
  `
  return rows.length > 0
}

export async function updateVehiclePdf({ id, file, pdfBase64 }) {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) return null
  if (!pdfBase64 || !String(pdfBase64).trim()) return null

  const cleanFile = sanitizePdfFilename(file || `ecu-${numericId}.pdf`)

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const vehicle = store.vehicles.find(v => Number(v.id) === numericId)
    if (!vehicle) return null

    if (vehicle.pdfPath) {
      const oldFullPath = path.join(STORAGE_DIR, vehicle.pdfPath)
      if (fs.existsSync(oldFullPath)) {
        fs.unlinkSync(oldFullPath)
      }
    }

    const storedFilename = `${numericId}-${cleanFile}`
    const pdfPath = path.join('pdfs', storedFilename)
    fs.writeFileSync(path.join(STORAGE_DIR, pdfPath), Buffer.from(pdfBase64, 'base64'))

    vehicle.file = cleanFile
    vehicle.hasPdf = true
    vehicle.pdfPath = pdfPath
    writeLocalStore(store)

    const { pdfPath: _ignored, ...safeRecord } = vehicle
    return safeRecord
  }

  const sql = await getNeonSql()
  const rows = await sql`
    UPDATE vehicles
    SET file = ${cleanFile},
        pdf_data = ${pdfBase64}
    WHERE id = ${numericId}
    RETURNING id, year, make, model, engine, ecu, file, (pdf_data IS NOT NULL AND pdf_data <> '') AS has_pdf
  `
  const row = rows[0]
  if (!row) return null
  return {
    id: Number(row.id),
    year: Number(row.year),
    make: row.make,
    model: row.model,
    engine: row.engine,
    ecu: row.ecu,
    file: row.file,
    hasPdf: Boolean(row.has_pdf),
  }
}

export async function getVehiclePdf(id) {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) return null

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const vehicle = store.vehicles.find(v => Number(v.id) === numericId)
    if (!vehicle || !vehicle.hasPdf || !vehicle.pdfPath) return null
    const fullPath = path.join(STORAGE_DIR, vehicle.pdfPath)
    if (!fs.existsSync(fullPath)) return null
    return {
      file: vehicle.file,
      buffer: fs.readFileSync(fullPath),
    }
  }

  const sql = await getNeonSql()
  const rows = await sql`
    SELECT file, pdf_data
    FROM vehicles
    WHERE id = ${numericId}
    LIMIT 1
  `
  const row = rows[0]
  if (!row || !row.pdf_data) return null
  return {
    file: row.file,
    buffer: Buffer.from(row.pdf_data, 'base64'),
  }
}

function generateTokenCode() {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase()
  const part2 = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `DEX-${part1}-${part2}`
}

function normalizeTokenRow(row) {
  return {
    code: row.code,
    buyerName: row.buyer_name ?? row.buyerName,
    note: row.note || '',
    maxDevices: Number(row.max_devices ?? row.maxDevices ?? 1),
    boundDevices: Array.isArray(row.bound_devices)
      ? row.bound_devices
      : (Array.isArray(row.boundDevices) ? row.boundDevices : []),
    isActive: Boolean(row.is_active ?? row.isActive ?? true),
    expiresAt: row.expires_at ?? row.expiresAt ?? null,
    lastAccessedAt: row.last_accessed_at ?? row.lastAccessedAt ?? null,
    createdAt: row.created_at ?? row.createdAt,
  }
}

export async function listBuyerTokens() {
  if (!isDatabaseConfigured()) {
    if (process.env.VERCEL) {
      return []
    }
    const store = readLocalStore()
    return [...(store.buyerTokens || [])]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(normalizeTokenRow)
  }

  const sql = await getNeonSql()
  const rows = await sql`
    SELECT code, buyer_name, note, max_devices, bound_devices, is_active, expires_at, last_accessed_at, created_at
    FROM buyer_tokens
    ORDER BY created_at DESC
  `
  return rows.map(normalizeTokenRow)
}

export async function findBuyerToken(code) {
  const normalized = String(code || '').trim().toUpperCase()
  if (!normalized) return null

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const found = (store.buyerTokens || []).find(t => t.code === normalized)
    return found ? normalizeTokenRow(found) : null
  }

  const sql = await getNeonSql()
  const rows = await sql`
    SELECT code, buyer_name, note, max_devices, bound_devices, is_active, expires_at, last_accessed_at, created_at
    FROM buyer_tokens
    WHERE code = ${normalized}
    LIMIT 1
  `
  return rows[0] ? normalizeTokenRow(rows[0]) : null
}

export async function createBuyerToken({ buyerName, note = '', maxDevices = 1, validDays = null }) {
  const code = generateTokenCode()
  const cleanName = String(buyerName || '').trim()
  const cleanNote = String(note || '').trim()
  const cleanMaxDevices = Math.max(1, Math.min(10, Number(maxDevices) || 1))
  const days = Number(validDays)
  const expiresAt = Number.isFinite(days) && days > 0
    ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    : null
  const createdAt = new Date().toISOString()

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const record = {
      code,
      buyerName: cleanName,
      note: cleanNote,
      maxDevices: cleanMaxDevices,
      boundDevices: [],
      isActive: true,
      expiresAt,
      lastAccessedAt: null,
      createdAt,
    }
    store.buyerTokens = store.buyerTokens || []
    store.buyerTokens.unshift(record)
    writeLocalStore(store)
    return normalizeTokenRow(record)
  }

  const sql = await getNeonSql()
  const rows = await sql`
    INSERT INTO buyer_tokens (code, buyer_name, note, max_devices, expires_at)
    VALUES (${code}, ${cleanName}, ${cleanNote}, ${cleanMaxDevices}, ${expiresAt})
    RETURNING code, buyer_name, note, max_devices, bound_devices, is_active, expires_at, last_accessed_at, created_at
  `
  return normalizeTokenRow(rows[0])
}

export async function verifyAndBindBuyerToken({ code, deviceId, deviceLabel = '' }) {
  const normalizedCode = String(code || '').trim().toUpperCase()
  const cleanDeviceId = String(deviceId || '').trim()
  if (!normalizedCode || !cleanDeviceId) {
    return { ok: false, status: 400, error: 'Kode akses dan identitas perangkat diperlukan.' }
  }

  const token = await findBuyerToken(normalizedCode)
  if (!token) {
    return { ok: false, status: 404, error: 'Link atau kode akses tidak ditemukan.' }
  }
  if (!token.isActive) {
    return { ok: false, status: 403, error: 'Akses ini telah dinonaktifkan oleh Admin.' }
  }
  if (token.expiresAt && new Date(token.expiresAt).getTime() < Date.now()) {
    return { ok: false, status: 403, error: 'Masa aktif link akses ini sudah berakhir.' }
  }

  const nowIso = new Date().toISOString()
  const existingDevice = token.boundDevices.find(d => d.deviceId === cleanDeviceId)
  let updatedDevices = token.boundDevices

  if (!existingDevice) {
    if (token.boundDevices.length >= token.maxDevices) {
      return {
        ok: false,
        status: 403,
        error: `Link akses sudah terkunci di ${token.maxDevices} perangkat lain. Hubungi Admin jika perlu reset perangkat.`,
      }
    }
    updatedDevices = [
      ...token.boundDevices,
      {
        deviceId: cleanDeviceId,
        label: String(deviceLabel || 'Browser').slice(0, 80),
        boundAt: nowIso,
      },
    ]
  }

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const target = (store.buyerTokens || []).find(t => t.code === normalizedCode)
    if (target) {
      target.boundDevices = updatedDevices
      target.lastAccessedAt = nowIso
      writeLocalStore(store)
    }
  } else {
    const sql = await getNeonSql()
    const jsonDevices = JSON.stringify(updatedDevices)
    await sql`
      UPDATE buyer_tokens
      SET bound_devices = ${jsonDevices}::jsonb,
          last_accessed_at = ${nowIso}
      WHERE code = ${normalizedCode}
    `
  }

  return {
    ok: true,
    token: {
      ...token,
      boundDevices: updatedDevices,
      lastAccessedAt: nowIso,
    },
  }
}

export async function updateBuyerToken(code, action) {
  const normalizedCode = String(code || '').trim().toUpperCase()
  if (!normalizedCode) return null

  if (!isDatabaseConfigured()) {
    const store = readLocalStore()
    const index = (store.buyerTokens || []).findIndex(t => t.code === normalizedCode)
    if (index === -1) return null

    if (action === 'delete') {
      store.buyerTokens.splice(index, 1)
      writeLocalStore(store)
      return { deleted: true }
    }
    if (action === 'toggle') {
      store.buyerTokens[index].isActive = !store.buyerTokens[index].isActive
    } else if (action === 'reset_devices') {
      store.buyerTokens[index].boundDevices = []
    }
    writeLocalStore(store)
    return normalizeTokenRow(store.buyerTokens[index])
  }

  const sql = await getNeonSql()
  if (action === 'delete') {
    const rows = await sql`DELETE FROM buyer_tokens WHERE code = ${normalizedCode} RETURNING code`
    return rows.length ? { deleted: true } : null
  }
  if (action === 'toggle') {
    const rows = await sql`
      UPDATE buyer_tokens
      SET is_active = NOT is_active
      WHERE code = ${normalizedCode}
      RETURNING code, buyer_name, note, max_devices, bound_devices, is_active, expires_at, last_accessed_at, created_at
    `
    return rows[0] ? normalizeTokenRow(rows[0]) : null
  }
  if (action === 'reset_devices') {
    const rows = await sql`
      UPDATE buyer_tokens
      SET bound_devices = '[]'::jsonb
      WHERE code = ${normalizedCode}
      RETURNING code, buyer_name, note, max_devices, bound_devices, is_active, expires_at, last_accessed_at, created_at
    `
    return rows[0] ? normalizeTokenRow(rows[0]) : null
  }
  return null
}

export async function getActiveSession(request) {
  const session = getRawSession(request)
  if (!session) return null

  if (session.role === 'admin') {
    return {
      role: 'admin',
      username: session.username,
      name: session.name,
    }
  }

  if (session.role === 'buyer' && session.tokenCode && session.deviceId) {
    const token = await findBuyerToken(session.tokenCode)
    if (!token || !token.isActive) return null
    if (token.expiresAt && new Date(token.expiresAt).getTime() < Date.now()) return null
    const stillBound = token.boundDevices.some(d => d.deviceId === session.deviceId)
    if (!stillBound) return null

    return {
      role: 'buyer',
      name: token.buyerName,
      tokenCode: token.code,
      deviceId: session.deviceId,
    }
  }

  return null
}
