import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

function drawCanvasWatermark(canvas, watermarkLines, pixelRatio = 1) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const text = watermarkLines.filter(Boolean).join('  •  ')
  const fontSize = Math.max(14, Math.round(15 * pixelRatio))
  const stepX = Math.round(360 * pixelRatio)
  const stepY = Math.round(180 * pixelRatio)

  ctx.save()
  ctx.globalAlpha = 0.22
  ctx.fillStyle = '#d46d24'
  ctx.font = `bold ${fontSize}px "DM Mono", monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((-28 * Math.PI) / 180)

  const diag = Math.hypot(canvas.width, canvas.height)
  for (let y = -diag; y <= diag; y += stepY) {
    for (let x = -diag; x <= diag; x += stepX) {
      ctx.fillText(text, x, y)
    }
  }
  ctx.restore()
}

export function buildWatermarkText(user) {
  const now = new Date()
  const stamp = now.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  if (!user) return ['DEX AUTOSPORT', stamp]
  if (user.role === 'admin') {
    return ['ADMIN PREVIEW', user.name || 'DEX', stamp]
  }
  return [
    'DEX PROTECTED',
    user.name || 'PEMBELI',
    user.tokenCode || '',
    stamp,
  ]
}

export function createPdfViewer({
  stageEl,
  canvas,
  pageInfoEl,
  prevBtn,
  nextBtn,
  zoomOutBtn,
  zoomInBtn,
  fitBtn,
  zoomLabelEl,
}) {
  let pdfDoc = null
  let currentPage = 1
  let scale = 1.4
  let currentWatermark = []
  let activeRenderTask = null

  async function renderPage() {
    if (!pdfDoc) return
    if (activeRenderTask) {
      try {
        activeRenderTask.cancel()
      } catch {
        // ignore cancel error
      }
    }

    const page = await pdfDoc.getPage(currentPage)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
    const viewport = page.getViewport({ scale })

    canvas.width = Math.floor(viewport.width * pixelRatio)
    canvas.height = Math.floor(viewport.height * pixelRatio)
    canvas.style.width = `${Math.floor(viewport.width)}px`
    canvas.style.height = `${Math.floor(viewport.height)}px`

    const ctx = canvas.getContext('2d')
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

    activeRenderTask = page.render({
      canvasContext: ctx,
      viewport,
    })

    try {
      await activeRenderTask.promise
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      drawCanvasWatermark(canvas, currentWatermark, pixelRatio)
    } catch (error) {
      if (error?.name !== 'RenderingCancelledException') {
        throw error
      }
    } finally {
      activeRenderTask = null
    }

    pageInfoEl.textContent = `Halaman ${currentPage} / ${pdfDoc.numPages}`
    zoomLabelEl.textContent = `${Math.round(scale * 100)}%`
    prevBtn.disabled = currentPage <= 1
    nextBtn.disabled = currentPage >= pdfDoc.numPages
  }

  prevBtn.addEventListener('click', () => {
    if (!pdfDoc || currentPage <= 1) return
    currentPage -= 1
    renderPage()
  })

  nextBtn.addEventListener('click', () => {
    if (!pdfDoc || currentPage >= pdfDoc.numPages) return
    currentPage += 1
    renderPage()
  })

  zoomOutBtn.addEventListener('click', () => {
    if (!pdfDoc || scale <= 0.6) return
    scale = Math.max(0.6, Number((scale - 0.25).toFixed(2)))
    renderPage()
  })

  zoomInBtn.addEventListener('click', () => {
    if (!pdfDoc || scale >= 3.2) return
    scale = Math.min(3.2, Number((scale + 0.25).toFixed(2)))
    renderPage()
  })

  async function fitToWidth() {
    if (!pdfDoc) return
    const page = await pdfDoc.getPage(currentPage)
    const baseViewport = page.getViewport({ scale: 1 })
    const availableWidth = Math.max(320, (stageEl?.clientWidth || 1000) - 56)
    scale = Number(Math.min(2.6, Math.max(0.9, availableWidth / baseViewport.width)).toFixed(2))
    await renderPage()
  }

  fitBtn?.addEventListener('click', () => {
    fitToWidth()
  })

  return {
    async load(arrayBuffer, user) {
      await this.destroy()
      currentWatermark = buildWatermarkText(user)
      currentPage = 1
      pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      await fitToWidth()
    },
    async fit() {
      await fitToWidth()
    },
    async destroy() {
      if (activeRenderTask) {
        try {
          activeRenderTask.cancel()
        } catch {
          // ignore
        }
        activeRenderTask = null
      }
      if (pdfDoc) {
        await pdfDoc.destroy()
        pdfDoc = null
      }
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    },
  }
}
