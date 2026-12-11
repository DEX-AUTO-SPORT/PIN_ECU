import './style.css'

const records = [
  { year: 2022, make: 'Toyota', model: 'Avanza 1.5 G', engine: '2NR-VE', ecu: 'Denso - 89661-BZK70', file: 'Toyota-Avanza-2NR-VE.pdf' },
  { year: 2021, make: 'Honda', model: 'Brio Satya 1.2', engine: 'L12B', ecu: 'Keihin - 37820-5YS', file: 'Honda-Brio-L12B.pdf' },
  { year: 2020, make: 'Mitsubishi', model: 'Xpander 1.5', engine: '4A91', ecu: 'Mitsubishi - E6T', file: 'Mitsubishi-Xpander-4A91.pdf' },
  { year: 2019, make: 'Suzuki', model: 'Ertiga 1.5', engine: 'K15B', ecu: 'Denso - 33920-80P', file: 'Suzuki-Ertiga-K15B.pdf' },
  { year: 2018, make: 'Daihatsu', model: 'Terios 1.5', engine: '2NR-VE', ecu: 'Denso - 89560-BZ', file: 'Daihatsu-Terios-2NR-VE.pdf' },
  { year: 2017, make: 'Toyota', model: 'Innova 2.0', engine: '1TR-FE', ecu: 'Denso - 89661-OK', file: 'Toyota-Innova-1TR-FE.pdf' },
  { year: 2016, make: 'Honda', model: 'Mobilio 1.5', engine: 'L15Z1', ecu: 'Keihin - 37820-5RL', file: 'Honda-Mobilio-L15Z1.pdf' },
  { year: 2015, make: 'Nissan', model: 'Grand Livina 1.5', engine: 'HR15DE', ecu: 'Hitachi - MEC', file: 'Nissan-Livina-HR15DE.pdf' },
]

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
