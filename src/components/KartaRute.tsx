import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Lokalitet } from '../data/lokaliteti'
import { ikonaSvg } from './Ikona'

type Tocka = { lat: number; lng: number; naziv: string }

interface Props {
  tocke: Lokalitet[] // lokaliteti u redoslijedu obilaska
  linija?: [number, number][] // geometrija rute; zadano: ravna linija kroz lokalitete
  oznake?: Record<number, [number, number]> // pomak kartice s nazivom (px)
  isprekidano?: boolean
  start?: Tocka // polazni grad (planer); inače START na prvom lokalitetu
  cilj?: Tocka
  imaPecat: (id: number) => boolean
  onOdaberi: (id: number) => void
}

const ime = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Karta s nacrtanom rutom i numeriranim, ilustriranim lokalitetima (kao ilustrirane karte ruta).
export function KartaRute({ tocke, linija, oznake = {}, isprekidano, start, cilj, imaPecat, onOdaberi }: Props) {
  const div = useRef<HTMLDivElement>(null)
  const karta = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!div.current) return
    const m = L.map(div.current, { zoomControl: false })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(m)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    karta.current = m
    return () => {
      m.remove()
      karta.current = null
    }
  }, [])

  useEffect(() => {
    const m = karta.current
    if (!m) return
    const sloj = L.layerGroup().addTo(m)
    const latlngs = linija ?? tocke.map((t) => [t.lat, t.lng] as [number, number])
    const granice: [number, number][] = [...latlngs, ...tocke.map((t) => [t.lat, t.lng] as [number, number])]

    if (latlngs.length > 1) {
      L.polyline(latlngs, { color: '#ffb300', weight: 14, opacity: 0.35 }).addTo(sloj) // zlatni sjaj
      L.polyline(latlngs, { color: '#ffd54a', weight: 4, dashArray: isprekidano ? '10 8' : undefined }).addTo(sloj)
    }

    for (const [kraj, tekst, klasa] of [
      [start, 'START', 'start'],
      [cilj, 'CILJ', 'start cilj'],
    ] as const) {
      if (!kraj) continue
      L.marker([kraj.lat, kraj.lng], {
        icon: L.divIcon({
          className: 'oznaka-omot',
          html: `<div class="grad-oznaka"><div class="${klasa}">${tekst}</div><b>${ime(kraj.naziv)}</b></div>`,
          iconSize: [0, 0],
        }),
        interactive: false,
      }).addTo(sloj)
    }

    tocke.forEach((t, i) => {
      const posjeceno = imaPecat(t.id)
      const [dx, dy] = oznake[t.id] ?? [0, -58]
      const html = `
        <div class="oznaka ${posjeceno ? 'posjeceno' : ''}">
          <svg class="oznaka-linija" style="overflow:visible"><line x1="0" y1="0" x2="${dx}" y2="${dy}"/></svg>
          <div class="oznaka-tocka"></div>
          <div class="marker" style="transform:translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))">
            ${i === 0 && !start ? '<div class="start">START</div>' : ''}
            <div class="marker-ilustracija">${ikonaSvg(t.ikona, 34)}${posjeceno ? '<span class="marker-pecat">✓</span>' : ''}</div>
            <div class="marker-broj">${i + 1}</div>
            <div class="marker-naziv">${ime(t.naziv)}</div>
          </div>
        </div>`
      L.marker([t.lat, t.lng], {
        icon: L.divIcon({ className: 'oznaka-omot', html, iconSize: [0, 0], iconAnchor: [0, 0] }),
        title: t.naziv,
      })
        .on('click', () => onOdaberi(t.id))
        .addTo(sloj)
    })

    if (granice.length) m.fitBounds(L.latLngBounds(granice), { paddingTopLeft: [90, 100], paddingBottomRight: [170, 100] })
    return () => {
      sloj.remove()
    }
  }, [tocke, linija, oznake, isprekidano, start, cilj, imaPecat, onOdaberi])

  return <div ref={div} className="karta" />
}
