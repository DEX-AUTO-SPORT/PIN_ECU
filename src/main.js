import './style.css'
import { buildWatermarkText, createPdfViewer } from './pdf-viewer.js'

const DEVICE_STORAGE_KEY = 'dex_ecu_device_id'

let records = []
let tokens = []
let currentUser = null
let appMode = 'local'

const gateView = document.querySelector('#gate-view')
const tabBuyer = document.querySelector('#tab-buyer')
const tabAdmin = document.querySelector('#tab-admin')
const buyerPanel = document.querySelector('#buyer-panel')
const adminLoginPanel = document.querySelector('#admin-login-panel')

const buyerForm = document.querySelector('#buyer-form')
const buyerCodeInput = document.querySelector('#buyer-code')
const buyerError = document.querySelector('#buyer-error')
const buyerSubmit = document.querySelector('#buyer-submit')

const loginForm = document.querySelector('#login-form')
const usernameInput = document.querySelector('#login-username')
const passwordInput = document.querySelector('#login-password')
const togglePasswordBtn = document.querySelector('#toggle-password')
const loginError = document.querySelector('#login-error')
const loginSubmit = document.querySelector('#login-submit')

const catalogView = document.querySelector('#catalog')
const userBadge = document.querySelector('#user-badge')
const adminPanel = document.querySelector('#admin-panel')
const protectionChip = document.querySelector('#protection-chip')
const logoutBtn = document.querySelector('#logout-btn')

const vehicleForm = document.querySelector('#vehicle-form')
const vehicleFeedback = document.querySelector('#vehicle-feedback')
const vehicleSubmit = document.querySelector('#vehicle-submit')

const tokenForm = document.querySelector('#token-form')
const tokenFeedback = document.querySelector('#token-feedback')
const tokenSubmit = document.querySelector('#token-submit')
const generatedLinkBox = document.querySelector('#generated-link-box')
const generatedLinkInput = document.querySelector('#generated-link-input')
const copyGeneratedLinkBtn = document.querySelector('#copy-generated-link')
const tokenListEl = document.querySelector('#token-list')
const tokenCountEl = document.querySelector('#token-count')

const arrowIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>'
const rows = document.querySelector('#rows')
const search = document.querySelector('#search')
const makeFilter = document.querySelector('#make-filter')
const yearFilter = document.querySelector('#year-filter')
const emptyState = document.querySelector('#empty')

const modal = document.querySelector('#modal')
const modalBox = document.querySelector('#modal-box')
const pdfControls = document.querySelector('#pdf-controls')
const pdfFullscreenBtn = document.querySelector('#pdf-fullscreen')
const pdfStage = document.querySelector('#pdf-stage')
const pdfPlaceholder = document.querySelector('#pdf-placeholder')
const placeholderWatermark = document.querySelector('#placeholder-watermark')
const privacyBlur = document.querySelector('#privacy-blur')
const modalHint = document.querySelector('#modal-hint')

const pdfViewer = createPdfViewer({
  stageEl: pdfStage,
  canvas: document.querySelector('#pdf-canvas'),
  pageInfoEl: document.querySelector('#pdf-page-info'),
  prevBtn: document.querySelector('#pdf-prev'),
  nextBtn: document.querySelector('#pdf-next'),
  zoomOutBtn: document.querySelector('#pdf-zoom-out'),
  zoomInBtn: document.querySelector('#pdf-zoom-in'),
  fitBtn: document.querySelector('#pdf-fit'),
  zoomLabelEl: document.querySelector('#pdf-zoom-label'),
})

function setViewerFullscreen(enabled) {
  modal.classList.toggle('is-fullscreen', enabled)
  modalBox.classList.toggle('is-fullscreen', enabled)
  pdfFullscreenBtn.textContent = enabled ? 'Mode Jendela' : 'Layar Penuh'
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function getOrCreateDeviceId() {
  let id = localStorage.getItem(DEVICE_STORAGE_KEY)
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(DEVICE_STORAGE_KEY, id)
  }
  return id
}

function getDeviceLabel() {
  const ua = navigator.userAgent || 'Browser'
  if (ua.includes('Edg/')) return 'Microsoft Edge'
  if (ua.includes('Chrome/')) return 'Google Chrome'
  if (ua.includes('Firefox/')) return 'Mozilla Firefox'
  if (ua.includes('Safari/')) return 'Safari'
  return 'Browser'
}

function switchGateTab(target) {
  const isAdmin = target === 'admin'
  tabBuyer.classList.toggle('active', !isAdmin)
  tabAdmin.classList.toggle('active', isAdmin)
  tabBuyer.setAttribute('aria-selected', String(!isAdmin))
  tabAdmin.setAttribute('aria-selected', String(isAdmin))
  buyerPanel.hidden = isAdmin
  adminLoginPanel.hidden = !isAdmin
  buyerError.hidden = true
  loginError.hidden = true
  if (isAdmin) {
    usernameInput.focus()
  } else {
    buyerCodeInput.focus()
  }
}

function showGateView(mode = appMode, defaultTab = 'buyer') {
  currentUser = null
  records = []
  tokens = []
  rows.innerHTML = ''
  modal.hidden = true
  pdfViewer.destroy()
  adminPanel.hidden = true
  catalogView.hidden = true
  document.body.classList.remove('no-select')
  gateView.hidden = false
  switchGateTab(defaultTab)
}

function showCatalogView(user) {
  currentUser = user
  const isAdmin = user.role === 'admin'
  userBadge.textContent = isAdmin
    ? `${user.name} (Admin)`
    : `Pembeli: ${user.name} · ${user.tokenCode}`
  adminPanel.hidden = !isAdmin
  protectionChip.hidden = isAdmin
  document.querySelector('#stat-access-mode').textContent = isAdmin ? 'Admin Penuh' : 'Baca Terproteksi'
  document.body.classList.toggle('no-select', !isAdmin)

  gateView.hidden = true
  catalogView.hidden = false
}

function populateFilters() {
  const prevMake = makeFilter.value
  const prevYear = yearFilter.value

  const makes = [...new Set(records.map(r => r.make))].sort((a, b) => a.localeCompare(b))
  const years = [...new Set(records.map(r => Number(r.year)))].sort((a, b) => b - a)

  makeFilter.innerHTML = '<option value="">Semua manufactur</option>' +
    makes.map(make => `<option value="${escapeHtml(make)}">${escapeHtml(make)}</option>`).join('')
  yearFilter.innerHTML = '<option value="">Semua tahun</option>' +
    years.map(year => `<option value="${year}">${year}</option>`).join('')

  if (makes.includes(prevMake)) makeFilter.value = prevMake
  if (years.includes(Number(prevYear))) yearFilter.value = prevYear

  document.querySelector('#stat-total-docs').textContent = records.length
  document.querySelector('#stat-total-makes').textContent = makes.length
  document.querySelector('#showing-total').textContent = records.length
}

function render() {
  const term = search.value.trim().toLowerCase()
  const visible = records.filter(record =>
    (!term || `${record.year} ${record.make} ${record.model} ${record.engine} ${record.ecu}`.toLowerCase().includes(term)) &&
    (!makeFilter.value || record.make === makeFilter.value) &&
    (!yearFilter.value || String(record.year) === yearFilter.value)
  )

  const isAdmin = currentUser?.role === 'admin'
  rows.innerHTML = visible.map(record => {
    const safeMake = escapeHtml(record.make)
    const avatarClass = escapeHtml(String(record.make || '').toLowerCase())
    const adminRowBtns = isAdmin
      ? `<button type="button" class="upload-row-btn" data-upload-id="${record.id}" data-model="${escapeHtml(`${record.make} ${record.model}`)}">${record.hasPdf ? 'Ganti PDF' : 'Upload PDF'}</button>
         <button type="button" class="delete-row-btn" data-delete-id="${record.id}" data-model="${escapeHtml(`${record.make} ${record.model}`)}">Hapus</button>`
      : ''

    return `
      <tr>
        <td><span class="year-tag">${Number(record.year)}</span></td>
        <td><span class="make-name"><span class="make-avatar ${avatarClass}">${safeMake.slice(0, 1)}</span>${safeMake}</span></td>
        <td><strong class="model-name">${escapeHtml(record.model)}</strong></td>
        <td><code>${escapeHtml(record.engine)}</code></td>
        <td><span class="ecu-name">${escapeHtml(record.ecu)}</span></td>
        <td>
          <div class="row-actions">
            <button type="button" class="pdf-button" data-id="${record.id}" data-has-pdf="${record.hasPdf ? '1' : '0'}" data-model="${escapeHtml(`${record.make} ${record.model}`)}" data-engine="${escapeHtml(record.engine)}">
              <span class="pdf-badge">${record.hasPdf ? 'PDF' : 'INFO'}</span> Lihat PDF ${arrowIcon}
            </button>
            ${adminRowBtns}
          </div>
        </td>
      </tr>`
  }).join('')

  emptyState.hidden = visible.length > 0
  if (visible.length === 0 && records.length > 0) {
    emptyState.textContent = 'Tidak ada data yang cocok. Coba kata kunci atau filter lain.'
  }
  document.querySelector('#record-count').textContent = `${visible.length} DATA`
  document.querySelector('#showing').textContent = visible.length
}

function buildBuyerAccessUrl(code) {
  return `${window.location.origin}/?access=${encodeURIComponent(code)}`
}

function renderTokens() {
  tokenCountEl.textContent = tokens.length
  if (tokens.length === 0) {
    tokenListEl.innerHTML = '<div class="text-[11px] text-[#788692]">Belum ada link pembeli. Buat di form atas untuk dibagikan ke pembeli.</div>'
    return
  }

  tokenListEl.innerHTML = tokens.map(token => {
    const isExpired = token.expiresAt && new Date(token.expiresAt).getTime() < Date.now()
    const statusLabel = !token.isActive ? 'NONAKTIF' : isExpired ? 'KEDALUWARSA' : 'AKTIF'
    const statusClass = token.isActive && !isExpired ? 'active' : 'inactive'
    const boundCount = token.boundDevices?.length || 0
    const expiryText = token.expiresAt
      ? `Exp: ${new Date(token.expiresAt).toLocaleDateString('id-ID')}`
      : 'Permanen'

    return `
      <div class="token-item">
        <div class="token-item-top">
          <span class="token-item-name">${escapeHtml(token.buyerName)}</span>
          <span class="token-status ${statusClass}">${statusLabel}</span>
        </div>
        <div class="token-item-meta">
          <span>Kode: ${escapeHtml(token.code)}</span>
          <span>Perangkat: ${boundCount}/${token.maxDevices}</span>
          <span>${expiryText}</span>
          ${token.note ? `<span>Catatan: ${escapeHtml(token.note)}</span>` : ''}
        </div>
        <div class="token-actions">
          <button type="button" class="mini-action-btn accent" data-token-copy="${escapeHtml(token.code)}">Salin Link</button>
          <button type="button" class="mini-action-btn" data-token-action="reset_devices" data-token-code="${escapeHtml(token.code)}" ${boundCount === 0 ? 'disabled' : ''}>Reset Perangkat</button>
          <button type="button" class="mini-action-btn" data-token-action="toggle" data-token-code="${escapeHtml(token.code)}">${token.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          <button type="button" class="mini-action-btn danger" data-token-action="delete" data-token-code="${escapeHtml(token.code)}">Hapus</button>
        </div>
      </div>
    `
  }).join('')
}

async function loadRecords() {
  try {
    const response = await fetch('/api/vehicles')
    if (response.status === 401) {
      showGateView()
      return
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    records = await response.json()
    populateFilters()
    render()
  } catch (error) {
    console.error('Gagal memuat katalog:', error)
    emptyState.hidden = false
    emptyState.textContent = 'Data katalog gagal dimuat. Coba muat ulang halaman.'
    document.querySelector('#record-count').textContent = 'ERROR'
    document.querySelector('#showing').textContent = '0'
  }
}

async function loadTokens() {
  if (currentUser?.role !== 'admin') return
  try {
    const response = await fetch('/api/tokens')
    if (!response.ok) return
    tokens = await response.json()
    renderTokens()
  } catch (error) {
    console.error('Gagal memuat token pembeli:', error)
  }
}

async function verifyBuyerCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase()
  if (!code) {
    buyerError.textContent = 'Kode akses wajib diisi.'
    buyerError.hidden = false
    return false
  }

  buyerError.hidden = true
  buyerSubmit.disabled = true
  buyerSubmit.textContent = 'Memverifikasi...'

  try {
    const response = await fetch('/api/access/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        deviceId: getOrCreateDeviceId(),
        deviceLabel: getDeviceLabel(),
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.user) {
      buyerError.textContent = data.error || 'Kode akses tidak valid atau sudah dipakai di perangkat lain.'
      buyerError.hidden = false
      return false
    }

    if (data.mode) appMode = data.mode
    if (window.location.search.includes('access=')) {
      window.history.replaceState({}, '', '/')
    }
    showCatalogView(data.user)
    await loadRecords()
    return true
  } catch (error) {
    console.error('Verifikasi token gagal:', error)
    buyerError.textContent = 'Tidak dapat terhubung ke server.'
    buyerError.hidden = false
    return false
  } finally {
    buyerSubmit.disabled = false
    buyerSubmit.textContent = 'Buka Katalog'
  }
}

async function bootstrap() {
  const params = new URLSearchParams(window.location.search)
  const accessCodeFromUrl = params.get('access')
  const wantAdminTab = params.has('admin') || window.location.hash === '#admin'

  if (accessCodeFromUrl) {
    gateView.hidden = false
    switchGateTab('buyer')
    buyerCodeInput.value = accessCodeFromUrl.toUpperCase()
    await verifyBuyerCode(accessCodeFromUrl)
    return
  }

  try {
    const response = await fetch('/api/auth/me')
    const data = await response.json().catch(() => ({}))
    if (data.mode) appMode = data.mode
    if (!response.ok || !data.user) {
      showGateView(appMode, wantAdminTab ? 'admin' : 'buyer')
      return
    }
    showCatalogView(data.user)
    await Promise.all([loadRecords(), loadTokens()])
  } catch (error) {
    console.error('Gagal memeriksa sesi:', error)
    showGateView('local', wantAdminTab ? 'admin' : 'buyer')
  }
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const commaIndex = result.indexOf(',')
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result)
    }
    reader.onerror = () => reject(new Error('Gagal membaca file PDF'))
    reader.readAsDataURL(file)
  })
}

function showFeedback(el, message, isError = false) {
  el.textContent = message
  el.classList.toggle('error', isError)
  el.hidden = false
}

async function copyText(text, buttonEl) {
  try {
    await navigator.clipboard.writeText(text)
    if (buttonEl) {
      const prev = buttonEl.textContent
      buttonEl.textContent = 'Tersalin!'
      setTimeout(() => { buttonEl.textContent = prev }, 1500)
    }
  } catch {
    generatedLinkInput.select()
  }
}

tabBuyer.addEventListener('click', () => switchGateTab('buyer'))
tabAdmin.addEventListener('click', () => switchGateTab('admin'))

buyerForm.addEventListener('submit', async event => {
  event.preventDefault()
  await verifyBuyerCode(buyerCodeInput.value)
})

loginForm.addEventListener('submit', async event => {
  event.preventDefault()
  loginError.hidden = true

  const username = usernameInput.value.trim()
  const password = passwordInput.value
  if (!username || !password) {
    loginError.textContent = 'Username dan password wajib diisi.'
    loginError.hidden = false
    return
  }

  loginSubmit.disabled = true
  loginSubmit.textContent = 'Memproses...'

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.user) {
      loginError.textContent = data.error || 'Login admin gagal.'
      loginError.hidden = false
      return
    }

    if (data.mode) appMode = data.mode
    passwordInput.value = ''
    showCatalogView(data.user)
    await Promise.all([loadRecords(), loadTokens()])
  } catch (error) {
    console.error('Gagal login:', error)
    loginError.textContent = 'Tidak dapat terhubung ke server.'
    loginError.hidden = false
  } finally {
    loginSubmit.disabled = false
    loginSubmit.textContent = 'Masuk sebagai Admin'
  }
})

togglePasswordBtn.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password'
  passwordInput.type = isPassword ? 'text' : 'password'
  togglePasswordBtn.textContent = isPassword ? 'Sembunyi' : 'Lihat'
})

logoutBtn.addEventListener('click', async () => {
  logoutBtn.disabled = true
  const wasAdmin = currentUser?.role === 'admin'
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch (error) {
    console.error('Gagal logout:', error)
  } finally {
    logoutBtn.disabled = false
    showGateView(appMode, wasAdmin ? 'admin' : 'buyer')
  }
})

vehicleForm.addEventListener('submit', async event => {
  event.preventDefault()
  vehicleFeedback.hidden = true

  const year = document.querySelector('#v-year').value.trim()
  const make = document.querySelector('#v-make').value.trim()
  const model = document.querySelector('#v-model').value.trim()
  const engine = document.querySelector('#v-engine').value.trim()
  const ecu = document.querySelector('#v-ecu').value.trim()
  const pdfInput = document.querySelector('#v-pdf')
  const fileObj = pdfInput.files?.[0]

  if (!year || !make || !model || !engine || !ecu || !fileObj) {
    showFeedback(vehicleFeedback, 'Semua kolom dan file PDF wajib diisi.', true)
    return
  }
  if (fileObj.size > 3 * 1024 * 1024) {
    showFeedback(vehicleFeedback, 'Ukuran file PDF maksimal 3 MB.', true)
    return
  }

  vehicleSubmit.disabled = true
  vehicleSubmit.textContent = 'Mengunggah...'

  try {
    const pdfBase64 = await readFileAsBase64(fileObj)
    const response = await fetch('/api/vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        year: Number(year),
        make,
        model,
        engine,
        ecu,
        file: fileObj.name,
        pdfBase64,
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      showFeedback(vehicleFeedback, data.error || 'Gagal menyimpan data ECU.', true)
      return
    }

    vehicleForm.reset()
    showFeedback(vehicleFeedback, `Berhasil menambahkan ${data.make} ${data.model} beserta PDF!`)
    await loadRecords()
  } catch (error) {
    console.error('Upload vehicle failed:', error)
    showFeedback(vehicleFeedback, 'Terjadi kesalahan saat mengunggah PDF.', true)
  } finally {
    vehicleSubmit.disabled = false
    vehicleSubmit.textContent = 'Simpan & Upload ke Database'
  }
})

tokenForm.addEventListener('submit', async event => {
  event.preventDefault()
  tokenFeedback.hidden = true

  const buyerName = document.querySelector('#t-name').value.trim()
  const note = document.querySelector('#t-note').value.trim()
  const maxDevices = document.querySelector('#t-devices').value
  const validDays = document.querySelector('#t-days').value.trim()

  if (!buyerName) {
    showFeedback(tokenFeedback, 'Nama pembeli wajib diisi.', true)
    return
  }

  tokenSubmit.disabled = true
  tokenSubmit.textContent = 'Membuat link...'

  try {
    const response = await fetch('/api/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName,
        note,
        maxDevices: Number(maxDevices) || 1,
        validDays: validDays ? Number(validDays) : null,
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.code) {
      showFeedback(tokenFeedback, data.error || 'Gagal membuat link pembeli.', true)
      return
    }

    tokenForm.reset()
    document.querySelector('#t-devices').value = '1'
    generatedLinkInput.value = buildBuyerAccessUrl(data.code)
    generatedLinkBox.hidden = false
    showFeedback(tokenFeedback, `Link untuk ${data.buyerName} berhasil dibuat (${data.code}).`)
    await loadTokens()
  } catch (error) {
    console.error('Create token failed:', error)
    showFeedback(tokenFeedback, 'Gagal terhubung ke server.', true)
  } finally {
    tokenSubmit.disabled = false
    tokenSubmit.textContent = 'Buat Link Pembeli'
  }
})

copyGeneratedLinkBtn.addEventListener('click', () => {
  copyText(generatedLinkInput.value, copyGeneratedLinkBtn)
})

tokenListEl.addEventListener('click', async event => {
  const copyBtn = event.target.closest('[data-token-copy]')
  if (copyBtn) {
    const url = buildBuyerAccessUrl(copyBtn.dataset.tokenCopy)
    await copyText(url, copyBtn)
    return
  }

  const actionBtn = event.target.closest('[data-token-action]')
  if (!actionBtn) return

  const { tokenAction, tokenCode } = actionBtn.dataset
  actionBtn.disabled = true

  try {
    if (tokenAction === 'delete') {
      await fetch(`/api/tokens?code=${encodeURIComponent(tokenCode)}`, { method: 'DELETE' })
    } else {
      await fetch('/api/tokens', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: tokenCode, action: tokenAction }),
      })
    }
    await loadTokens()
  } catch (error) {
    console.error('Token update failed:', error)
  } finally {
    actionBtn.disabled = false
  }
})

search.addEventListener('input', render)
makeFilter.addEventListener('change', render)
yearFilter.addEventListener('change', render)

async function openPdfModal(button) {
  const vehicleId = button.dataset.id
  const hasPdf = button.dataset.hasPdf === '1'
  const yearText = button.closest('tr').querySelector('.year-tag').textContent

  document.querySelector('#modal-title').textContent = button.dataset.model
  document.querySelector('#modal-detail').textContent = `Tahun ${yearText} • Nomor mesin ${button.dataset.engine}`

  privacyBlur.hidden = true
  pdfStage.hidden = true
  pdfControls.hidden = true
  pdfPlaceholder.hidden = true
  modal.hidden = false

  if (!hasPdf) {
    setViewerFullscreen(false)
    modalBox.classList.add('modal-compact')
    const wm = buildWatermarkText(currentUser).join('  •  ')
    placeholderWatermark.textContent = `${wm}\n${wm}\n${wm}`
    pdfPlaceholder.hidden = false
    modalHint.textContent = 'Data contoh ini belum memiliki PDF terunggah. Admin dapat mengunggah PDF baru melalui tombol Upload PDF atau Panel Admin.'
    return
  }

  modalBox.classList.remove('modal-compact')
  setViewerFullscreen(true)
  modalHint.textContent = 'Memuat dokumen PDF terproteksi...'
  try {
    const response = await fetch(`/api/vehicles/pdf?id=${encodeURIComponent(vehicleId)}`)
    if (response.status === 401) {
      closePdfModal()
      showGateView()
      return
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    const buffer = await response.arrayBuffer()
    pdfStage.hidden = false
    pdfControls.hidden = false
    await pdfViewer.load(buffer, currentUser)
    modalHint.textContent = 'Dokumen dilindungi watermark pembeli. Klik kanan, salin, cetak, dan unduh dinonaktifkan.'
  } catch (error) {
    console.error('Gagal membuka PDF:', error)
    pdfPlaceholder.hidden = false
    modalHint.textContent = 'Gagal memuat file PDF dari server.'
  }
}

function closePdfModal() {
  modal.hidden = true
  privacyBlur.hidden = true
  setViewerFullscreen(false)
  pdfViewer.destroy()
}

pdfFullscreenBtn.addEventListener('click', () => {
  const next = !modalBox.classList.contains('is-fullscreen')
  setViewerFullscreen(next)
  pdfViewer.fit()
})

function pickAndUploadRowPdf(vehicleId, buttonEl) {
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'application/pdf,.pdf'
  picker.addEventListener('change', async () => {
    const fileObj = picker.files?.[0]
    if (!fileObj) return
    if (fileObj.size > 3 * 1024 * 1024) {
      window.alert('Ukuran file PDF maksimal 3 MB.')
      return
    }

    const prevText = buttonEl.textContent
    buttonEl.disabled = true
    buttonEl.textContent = 'Mengunggah...'
    try {
      const pdfBase64 = await readFileAsBase64(fileObj)
      const response = await fetch('/api/vehicles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: Number(vehicleId),
          file: fileObj.name,
          pdfBase64,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        window.alert(data.error || 'Gagal mengunggah PDF.')
        return
      }
      await loadRecords()
    } catch (error) {
      console.error('Row PDF upload failed:', error)
      window.alert('Terjadi kesalahan saat mengunggah PDF.')
    } finally {
      buttonEl.disabled = false
      buttonEl.textContent = prevText
    }
  })
  picker.click()
}

document.addEventListener('click', async event => {
  const uploadBtn = event.target.closest('[data-upload-id]')
  if (uploadBtn) {
    pickAndUploadRowPdf(uploadBtn.dataset.uploadId, uploadBtn)
    return
  }

  const deleteBtn = event.target.closest('[data-delete-id]')
  if (deleteBtn) {
    const id = deleteBtn.dataset.deleteId
    const label = deleteBtn.dataset.model
    if (!window.confirm(`Hapus data "${label}" dari katalog?`)) return
    deleteBtn.disabled = true
    try {
      const response = await fetch(`/api/vehicles?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (response.ok) await loadRecords()
    } finally {
      deleteBtn.disabled = false
    }
    return
  }

  const button = event.target.closest('.pdf-button')
  if (button) {
    await openPdfModal(button)
  }
})

document.querySelector('#close-modal').addEventListener('click', closePdfModal)
document.querySelector('#modal-done').addEventListener('click', closePdfModal)
modal.addEventListener('click', event => { if (event.target === modal) closePdfModal() })

// Proteksi konten (anti klik kanan, copy, save, print, dan privacy blur saat pindah window)
document.addEventListener('contextmenu', event => {
  if (!modal.hidden || currentUser?.role === 'buyer') {
    event.preventDefault()
  }
})

document.addEventListener('dragstart', event => {
  if (!modal.hidden || currentUser?.role === 'buyer') {
    event.preventDefault()
  }
})

document.addEventListener('copy', event => {
  const activeTag = document.activeElement?.tagName
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return
  if (!modal.hidden || currentUser?.role === 'buyer') {
    event.preventDefault()
  }
})

document.addEventListener('keydown', event => {
  if (!currentUser) return

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    search.focus()
    return
  }
  if (event.key === 'Escape' && !modal.hidden) {
    closePdfModal()
    return
  }

  const key = event.key.toLowerCase()
  const isMod = event.ctrlKey || event.metaKey
  const isBlockedCombo =
    (isMod && ['s', 'p', 'u'].includes(key)) ||
    (isMod && event.shiftKey && ['i', 'j', 'c'].includes(key)) ||
    event.key === 'F12'

  if (isBlockedCombo && (!modal.hidden || currentUser.role === 'buyer')) {
    event.preventDefault()
  }
})

function updatePrivacyShield(blurred) {
  if (modal.hidden || currentUser?.role !== 'buyer' || pdfStage.hidden) return
  privacyBlur.hidden = !blurred
}

window.addEventListener('blur', () => updatePrivacyShield(true))
window.addEventListener('focus', () => updatePrivacyShield(false))
document.addEventListener('visibilitychange', () => {
  updatePrivacyShield(document.hidden)
})

bootstrap()
