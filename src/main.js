import './style.css'

let records = []

const arrowIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>'
const rows = document.querySelector('#rows')
const search = document.querySelector('#search')
const makeFilter = document.querySelector('#make-filter')
const yearFilter = document.querySelector('#year-filter')
const modal = document.querySelector('#modal')

function render() {
  const term = search.value.trim().toLowerCase()
  const visible = records.filter(record =>
    (!term || Object.values(record).join(' ').toLowerCase().includes(term)) &&
    (!makeFilter.value || record.make === makeFilter.value) &&
    (!yearFilter.value || String(record.year) === yearFilter.value)
  )

  rows.innerHTML = visible.map(record => `
    <tr>
      <td><span class="year-tag">${record.year}</span></td>
      <td><span class="make-name"><span class="make-avatar ${record.make.toLowerCase()}">${record.make[0]}</span>${record.make}</span></td>
      <td><strong class="model-name">${record.model}</strong></td>
      <td><code>${record.engine}</code></td>
      <td><span class="ecu-name">${record.ecu}</span></td>
      <td><button class="pdf-button" data-file="${record.file}" data-model="${record.make} ${record.model}" data-engine="${record.engine}"><span class="pdf-badge">PDF</span> Lihat PDF ${arrowIcon}</button></td>
    </tr>`).join('')

  document.querySelector('#empty').hidden = visible.length > 0
  document.querySelector('#record-count').textContent = `${visible.length} DATA`
  document.querySelector('#showing').textContent = visible.length
}

async function loadRecords() {
  try {
    const response = await fetch('/api/vehicles')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    records = await response.json()
    render()
  } catch (error) {
    console.error('Gagal memuat katalog:', error)
    document.querySelector('#empty').hidden = false
    document.querySelector('#empty').textContent = 'Data katalog gagal dimuat. Coba muat ulang halaman.'
    document.querySelector('#record-count').textContent = 'ERROR'
    document.querySelector('#showing').textContent = '0'
  }
}

search.addEventListener('input', render)
makeFilter.addEventListener('change', render)
yearFilter.addEventListener('change', render)

document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    search.focus()
  }
  if (event.key === 'Escape') modal.hidden = true
})

document.addEventListener('click', event => {
  const button = event.target.closest('.pdf-button')
  if (!button) return
  document.querySelector('#modal-title').textContent = button.dataset.model
  document.querySelector('#modal-detail').textContent = `Tahun ${button.closest('tr').querySelector('.year-tag').textContent} - Nomor mesin ${button.dataset.engine}`
  modal.hidden = false
})

document.querySelector('#close-modal').addEventListener('click', () => { modal.hidden = true })
document.querySelector('#modal-done').addEventListener('click', () => { modal.hidden = true })
modal.addEventListener('click', event => { if (event.target === modal) modal.hidden = true })
render()
loadRecords()
