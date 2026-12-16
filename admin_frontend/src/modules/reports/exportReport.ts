import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import dayjs from 'dayjs'
import { formatCell } from './format'
import type { ReportResult } from './reportService'

const filtersLine = (r: ReportResult) =>
  Object.entries(r.filters)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
    .join('   |   ')

/** draw a recharts <svg> onto a canvas so it can be placed in the PDF */
const svgToPng = (svg: SVGSVGElement): Promise<{ url: string; w: number; h: number } | null> =>
  new Promise((resolve) => {
    try {
      const box = svg.getBoundingClientRect()
      const w = Math.max(1, Math.round(box.width))
      const h = Math.max(1, Math.round(box.height))
      const clone = svg.cloneNode(true) as SVGSVGElement
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('width', String(w))
      clone.setAttribute('height', String(h))

      const img = new Image()
      img.onload = () => {
        const scale = 2
        const canvas = document.createElement('canvas')
        canvas.width = w * scale
        canvas.height = h * scale
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(null)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.scale(scale, scale)
        ctx.drawImage(img, 0, 0, w, h)
        resolve({ url: canvas.toDataURL('image/png'), w, h })
      }
      img.onerror = () => resolve(null)
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone))
    } catch {
      resolve(null)
    }
  })

export async function downloadPdf(report: ReportResult, chartEls: (HTMLElement | null)[] = []) {
  const landscape = report.columns.length > 6
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 36
  let y = margin

  // header
  doc.setFont('helvetica', 'bold').setFontSize(18).text(report.title, margin, y + 14)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(100)
  doc.text(`${report.group} report · generated ${dayjs(report.generated_at).format('DD MMM YYYY, hh:mm A')}`, margin, y + 30)
  const fl = filtersLine(report)
  if (fl) doc.text(doc.splitTextToSize(fl, pageW - margin * 2), margin, y + 44)
  y += fl ? 64 : 50
  doc.setTextColor(0)

  // summary cards, 4 per row
  const cardW = (pageW - margin * 2 - 3 * 8) / 4
  report.summary.forEach((c, i) => {
    const x = margin + (i % 4) * (cardW + 8)
    const cy = y + Math.floor(i / 4) * 52
    doc.setDrawColor(210).setFillColor(248, 250, 252).roundedRect(x, cy, cardW, 44, 4, 4, 'FD')
    doc.setFontSize(8).setTextColor(100).text(c.label, x + 8, cy + 14)
    doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(0).text(formatCell(c.value, c.format).replace('₹', 'Rs. '), x + 8, cy + 31)
    if (c.hint) doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(120).text(String(c.hint), x + 8, cy + 40)
    doc.setFont('helvetica', 'normal')
  })
  y += Math.ceil(report.summary.length / 4) * 52 + 8

  // charts (best effort)
  for (const el of chartEls) {
    const svg = el?.querySelector('svg.recharts-surface') as SVGSVGElement | null
    if (!svg) continue
    const png = await svgToPng(svg)
    if (!png) continue
    const w = Math.min(pageW - margin * 2, 460)
    const h = (png.h / png.w) * w
    if (y + h > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage()
      y = margin
    }
    doc.addImage(png.url, 'PNG', margin, y, w, h)
    y += h + 12
  }

  // table
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 40 },
    head: [report.columns.map((c) => c.label)],
    body: report.rows.map((r) => report.columns.map((c) => formatCell(r[c.key], c.format).replace('₹', 'Rs. '))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: Object.fromEntries(report.columns.map((c, i) => [i, { halign: c.align }])),
  })

  // page numbers
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8).setTextColor(130)
    doc.text(`Page ${i} of ${pages}`, pageW - margin, doc.internal.pageSize.getHeight() - 20, { align: 'right' })
  }

  doc.save(`${report.key}-${dayjs().format('YYYY-MM-DD')}.pdf`)
}

export function downloadCsv(report: ReportResult) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const lines = [
    report.columns.map((c) => esc(c.label)).join(','),
    ...report.rows.map((r) => report.columns.map((c) => esc(formatCell(r[c.key], c.format))).join(',')),
  ]
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${report.key}-${dayjs().format('YYYY-MM-DD')}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
