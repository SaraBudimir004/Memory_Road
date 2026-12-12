import { useEffect, useMemo, useRef, useState } from 'react'
import maplibregl, { type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Lokalitet, Ruta } from '../data/lokaliteti'
import type { Objava } from '../data/stanje'
import { ikonaSvg } from './Ikona'
import { citajObjave } from '../data/drustveno'
import { govori, govorPodrzan, pricaZa, utisaj } from '../data/vodic'

type LngLat = [number, number]

interface Props {
  ruta: Ruta
  tocke: Lokalitet[]
  linija?: LngLat[] // gotova geometrija (npr. iz planera); inače se računa kroz lokalitete
  krajevi?: { start: { naziv: string; lat: number; lng: number }; cilj?: { naziv: string; lat: number; lng: number } }
  objave: Objava[]
  bezUvoda?: boolean // uvodnu karticu prikazuje roditelj (donja ploča)
  pokreni?: number // promjena broja = pokreni turu izvana
  imaPecat: (id: number) => boolean
  onOtvori: (id: number) => void
}

// Noćni stil s 3D zgradama (OpenFreeMap vektorske karte, OpenStreetMap podaci, bez API ključa)
const NOCNI_STIL: StyleSpecification = {
  version: 8,
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap' },
  },
  layers: [
    { id: 'pozadina', type: 'background', paint: { 'background-color': '#0b1233' } },
    { id: 'zelenilo', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#123a35', 'fill-opacity': 0.7 } },
    {
      id: 'pokrov', type: 'fill', source: 'omt', 'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland']]],
      paint: { 'fill-color': '#10302e', 'fill-opacity': 0.55 },
    },
    { id: 'voda', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#050a1f' } },
    { id: 'rijeke', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#0a1840', 'line-width': 2 } },
    {
      id: 'ceste', type: 'line', source: 'omt', 'source-layer': 'transportation',
      paint: {
        'line-color': '#26326b',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 16, 4, 18, 10],
      },
    },
    {
      id: 'zgrade', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#2a3672', 20, '#38479a', 60, '#4b5cc0'],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.92,
      },
    },
  ],
}

// Udaljenost u km (haversine)
function km(a: LngLat, b: LngLat) {
  const r = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(r(b[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(r(b[0] - a[0]) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

function smjer(a: LngLat, b: LngLat) {
  const r = (x: number) => (x * Math.PI) / 180
  const y = Math.sin(r(b[0] - a[0])) * Math.cos(r(b[1]))
  const x = Math.cos(r(a[1])) * Math.sin(r(b[1])) - Math.sin(r(a[1])) * Math.cos(r(b[1])) * Math.cos(r(b[0] - a[0]))
  return (Math.atan2(y, x) * 180) / Math.PI
}

// Ruta po stvarnim putevima (FOSSGIS OSRM: pješice ili autom); bez interneta ravne linije
async function geometrija(ruta: Ruta, tocke: Lokalitet[], pocetak?: { lat: number; lng: number }): Promise<LngLat[]> {
  const ravno = [...(pocetak ? [[pocetak.lng, pocetak.lat] as LngLat] : []), ...tocke.map((t) => [t.lng, t.lat] as LngLat)]
  try {
    const profil = ruta.nacin === 'pjesice' ? 'foot' : 'car'
    const coords = ravno.map((c) => c.join(',')).join(';')
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(`https://routing.openstreetmap.de/routed-${profil}/route/v1/${profil === 'foot' ? 'foot' : 'driving'}/${coords}?overview=full&geometries=geojson`, { signal: ctrl.signal })
    clearTimeout(t)
    const j = await r.json()
    const c = j.routes?.[0]?.geometry?.coordinates as LngLat[] | undefined
    return c && c.length > 1 ? c : ravno
  } catch {
    return ravno
  }
}

const linijaGeo = (c: LngLat[]) => ({
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'LineString' as const, coordinates: c.length > 1 ? c : [...c, ...c] },
})

export default function Tura3D({ ruta, tocke, linija, krajevi, objave, bezUvoda, pokreni, imaPecat, onOtvori }: Props) {
  const div = useRef<HTMLDivElement>(null)
  const karta = useRef<maplibregl.Map | null>(null)
  const markeri = useRef<maplibregl.Marker[]>([])
  const animacija = useRef(0)
  const [spremna, setSpremna] = useState(false)
  const [put, setPut] = useState<LngLat[]>([])
  const [indeks, setIndeks] = useState(-1) // -1 = pregled cijele rute
  const [igra, setIgra] = useState(false)
  const [prijedeno, setPrijedeno] = useState(0)
  const [bezWebGL, setBezWebGL] = useState(false)
  const [putuje, setPutuje] = useState(false)
  const prethodniIndeks = useRef(-1)
  const [glas, setGlas] = useState(false) // pripovijedanje kartica naglas
  const [prica, setPrica] = useState(false) // vodič trenutno govori

  // Za svaki lokalitet: indeks najbliže točke na ruti i kumulativni kilometri
  const { vrhovi, kumulativno } = useMemo(() => {
    const kum = [0]
    for (let i = 1; i < put.length; i++) kum.push(kum[i - 1] + km(put[i - 1], put[i]))
    const v: number[] = []
    let od = 0
    for (const t of tocke) {
      let naj = od, d = Infinity
      for (let i = od; i < put.length; i++) {
        const x = km(put[i], [t.lng, t.lat])
        if (x < d) { d = x; naj = i }
      }
      v.push(naj)
      od = naj
    }
    return { vrhovi: v, kumulativno: kum }
  }, [put, tocke])

  // Karta (jednom)
  useEffect(() => {
    if (!div.current) return
    let m: maplibregl.Map
    try {
      m = new maplibregl.Map({
        container: div.current,
        style: NOCNI_STIL,
        center: [17.815, 43.338],
        zoom: 14,
        pitch: 55,
        attributionControl: { compact: true },
        canvasContextAttributes: { antialias: true },
      })
    } catch {
      setBezWebGL(true)
      return
    }
    m.once('style.load', () => {
      m.addSource('ruta', { type: 'geojson', data: linijaGeo([]) })
      m.addSource('prijedeno', { type: 'geojson', data: linijaGeo([]) })
      m.addLayer({ id: 'ruta-slabo', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#b8860b', 'line-width': 4, 'line-opacity': 0.45, 'line-dasharray': [1, 1.5] } })
      m.addLayer({ id: 'prijedeno-sjaj', type: 'line', source: 'prijedeno', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffb300', 'line-width': 18, 'line-blur': 12, 'line-opacity': 0.75 } })
      m.addLayer({ id: 'prijedeno', type: 'line', source: 'prijedeno', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffd54a', 'line-width': 5 } })
      setSpremna(true)
    })
    karta.current = m
    return () => {
      cancelAnimationFrame(animacija.current)
      m.remove()
      karta.current = null
    }
  }, [])

  // Nova ruta: geometrija + pregled
  useEffect(() => {
    let aktivno = true
    setIndeks(-1)
    setIgra(false)
    setPrijedeno(0)
    prethodniIndeks.current = -1
    if (linija && linija.length > 1) setPut(linija)
    else geometrija(ruta, tocke, krajevi && !krajevi.cilj ? krajevi.start : undefined).then((g) => aktivno && setPut(g))
    return () => {
      aktivno = false
    }
  }, [ruta, tocke, linija, krajevi])

  // Oznake polaznog i odredišnog grada (planer)
  useEffect(() => {
    const m = karta.current
    if (!m || !spremna || !krajevi) return
    const oznake = (['start', 'cilj'] as const).filter((k) => krajevi[k]).map((k) => {
      const g = krajevi[k]!
      const el = document.createElement('div')
      el.className = `tura-grad tura-grad-${k}`
      el.innerHTML = `<span>${k === 'start' ? 'START' : 'CILJ'}</span><b></b>`
      el.querySelector('b')!.textContent = g.naziv
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([g.lng, g.lat]).addTo(m)
    })
    return () => oznake.forEach((o) => o.remove())
  }, [spremna, krajevi])

  useEffect(() => {
    const m = karta.current
    if (!m || !spremna || put.length < 2) return
    ;(m.getSource('ruta') as maplibregl.GeoJSONSource).setData(linijaGeo(put))
    ;(m.getSource('prijedeno') as maplibregl.GeoJSONSource).setData(linijaGeo([]))
  }, [spremna, put])

  // Markeri
  useEffect(() => {
    const m = karta.current
    if (!m || !spremna) return
    markeri.current.forEach((x) => x.remove())
    markeri.current = tocke.map((t, i) => {
      const el = document.createElement('button')
      el.className = 'tura-marker'
      el.innerHTML = `<span class="tura-broj">${i + 1}</span><span class="tura-strelica"></span>`
      el.title = t.naziv
      el.addEventListener('click', () => {
        setIgra(false)
        setIndeks(i)
      })
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([t.lng, t.lat]).addTo(m)
    })
  }, [spremna, tocke])

  useEffect(() => {
    markeri.current.forEach((mk, i) => {
      const el = mk.getElement()
      el.classList.toggle('aktivan', i === indeks)
      el.classList.toggle('posjeceno', imaPecat(tocke[i]?.id))
    })
  }, [indeks, imaPecat, tocke, spremna])

  // Kamera i iscrtavanje prijeđenog dijela rute.
  // Naprijed: kartica se skloni, kamera prati vrh zlatne linije do sljedećeg lokaliteta, pa se kartica pojavi.
  useEffect(() => {
    const m = karta.current
    if (!m || !spremna || put.length < 2) return
    cancelAnimationFrame(animacija.current)
    const izvor = m.getSource('prijedeno') as maplibregl.GeoJSONSource
    const visina = div.current?.clientHeight ?? 600
    const prosli = prethodniIndeks.current
    prethodniIndeks.current = indeks
    const zum = ruta.nacin === 'pjesice' ? 17 : 13
    const zumPutovanja = ruta.nacin === 'pjesice' ? 17.3 : 12.6
    const dolazak = (cilj: LngLat, kut: number) => {
      m.easeTo({ center: cilj, zoom: zum, pitch: 60, bearing: kut, padding: { top: visina * 0.34, bottom: 80, left: 0, right: 0 }, duration: 900 })
      setPutuje(false)
    }

    if (indeks < 0) {
      setPutuje(false)
      const g = put.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(put[0], put[0]))
      m.fitBounds(g, { padding: { top: visina * 0.3, bottom: 120, left: 50, right: 50 }, pitch: 50, bearing: -12, duration: 1600 })
      izvor.setData(linijaGeo([]))
      setPrijedeno(0)
      return
    }

    const t = tocke[indeks]
    if (!t) return
    const cilj: LngLat = [t.lng, t.lat]
    const doVrha = vrhovi[indeks] ?? 0
    const sljedeca = tocke[indeks + 1]
    const kutNaCilju = indeks > 0 ? smjer([tocke[indeks - 1].lng, tocke[indeks - 1].lat], cilj) : sljedeca ? smjer(cilj, [sljedeca.lng, sljedeca.lat]) : 0

    // Od polazne točke (moja lokacija / polazni grad) do prvog lokaliteta putuje se animirano
    const odStarta = indeks === 0 && prosli < 0 && !!krajevi
    // Prvi lokalitet, skok unatrag ili preskakanje: bez putovanja
    if (!odStarta && (indeks === 0 || prosli < 0 || indeks !== prosli + 1)) {
      izvor.setData(linijaGeo(put.slice(0, doVrha + 1)))
      setPrijedeno(kumulativno[doVrha] ?? 0)
      setPutuje(true)
      m.easeTo({ center: cilj, zoom: zum, pitch: 60, bearing: kutNaCilju, padding: { top: visina * 0.34, bottom: 80, left: 0, right: 0 }, duration: 1800 })
      const id = setTimeout(() => setPutuje(false), 1800)
      return () => clearTimeout(id)
    }

    // Putovanje od prethodnog do ovog lokaliteta stalnom brzinom
    const odVrha = odStarta ? 0 : (vrhovi[prosli] ?? 0)
    const kmOd = kumulativno[odVrha] ?? 0
    const kmDo = kumulativno[doVrha] ?? kmOd
    const duzinaKm = Math.max(0.001, kmDo - kmOd)
    const trajanje = ruta.nacin === 'pjesice'
      ? Math.min(7000, Math.max(2500, duzinaKm * 9000))
      : Math.min(9000, Math.max(4000, duzinaKm * 120))
    setPutuje(true)

    let kut = m.getBearing()
    let i = odVrha
    const pocetak = performance.now()
    const korak = (sada: number) => {
      const f = Math.min(1, (sada - pocetak) / trajanje)
      const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2 // ease-in-out
      const d = kmOd + duzinaKm * e
      while (i < doVrha && (kumulativno[i + 1] ?? Infinity) < d) i++
      const a = put[i]
      const b = put[Math.min(i + 1, put.length - 1)]
      const seg = (kumulativno[i + 1] ?? d) - (kumulativno[i] ?? d)
      const u = seg > 0 ? (d - kumulativno[i]) / seg : 1
      const vrh: LngLat = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
      izvor.setData(linijaGeo([...put.slice(0, i + 1), vrh]))
      setPrijedeno(d)
      // kamera glatko prati smjer kretanja
      if (seg > 0) {
        const cilj = smjer(a, b)
        const razlika = ((cilj - kut + 540) % 360) - 180
        kut += razlika * 0.06
      }
      m.jumpTo({ center: vrh, zoom: zumPutovanja, pitch: 62, bearing: kut, padding: { top: visina * 0.22, bottom: 0, left: 0, right: 0 } })
      if (f < 1) animacija.current = requestAnimationFrame(korak)
      else {
        izvor.setData(linijaGeo(put.slice(0, doVrha + 1)))
        dolazak(cilj, kut)
      }
    }
    animacija.current = requestAnimationFrame(korak)
    return () => cancelAnimationFrame(animacija.current)
  }, [indeks, spremna, put, tocke, vrhovi, kumulativno, ruta.nacin, krajevi])

  // Pripovijedanje: po dolasku na lokalitet vodič pročita priču
  useEffect(() => {
    if (!glas || putuje || indeks < 0 || !tocke[indeks]) return
    let aktivno = true
    pricaZa(tocke[indeks], 'tura').then((tekst) => {
      if (!aktivno) return
      setPrica(true)
      govori(tekst, () => aktivno && setPrica(false))
    })
    return () => {
      aktivno = false
      utisaj()
      setPrica(false)
    }
  }, [glas, putuje, indeks, tocke])

  // Pokretanje ture izvana (gumb u donjoj ploči)
  useEffect(() => {
    if (pokreni) {
      setIndeks(-1)
      prethodniIndeks.current = -1
      setIgra(true)
    }
  }, [pokreni])

  // Automatska tura: nakon dolaska kratko zadrži karticu (ili pričekaj kraj priče) pa kreni dalje
  useEffect(() => {
    if (!igra || putuje || prica) return
    if (tocke.length === 0 || indeks >= tocke.length - 1) {
      setIgra(false)
      return
    }
    const id = setTimeout(() => setIndeks((i) => Math.min(tocke.length - 1, i + 1)), indeks < 0 ? 300 : 4500)
    return () => clearTimeout(id)
  }, [igra, putuje, indeks, tocke.length])

  const t = indeks >= 0 ? tocke[indeks] : null
  const ukupnoKm = kumulativno[kumulativno.length - 1] ?? 0

  return (
    <div className="tura">
      <div ref={div} className="tura-karta" />
      {bezWebGL && <p className="tura-bez">Vaš preglednik ne podržava 3D kartu (WebGL).</p>}

      {t && putuje ? (
        <div className="tura-putuje">→ {t.naziv}</div>
      ) : t ? (
        <KarticaLokaliteta key={t.id} t={t} broj={indeks + 1} objave={objave} posjeceno={imaPecat(t.id)} onOtvori={() => onOtvori(t.id)} />
      ) : bezUvoda ? null : (
        <div className="tura-kartica uvod">
          <span className="tura-znacka">RUTA</span>
          <h2>{ruta.naslov}</h2>
          <p>{tocke.length} lokaliteta · {ruta.trajanje}</p>
          {tocke.length > 0 && <button className="tura-gumb" onClick={() => setIgra(true)}>▶ Pokreni turu</button>}
        </div>
      )}

      <div className="tura-dno">
        <div className="tura-km">
          <b>{prijedeno.toFixed(1).replace('.', ',')} km</b>
          <span>{indeks >= 0 ? `${indeks + 1} od ${tocke.length}` : `ukupno ${ukupnoKm.toFixed(1).replace('.', ',')} km`}</span>
          <div className="tura-traka"><div style={{ width: `${ukupnoKm ? (prijedeno / ukupnoKm) * 100 : 0}%` }} /></div>
        </div>
        <div className="tura-kontrole">
          {govorPodrzan() && (
            <button className={glas ? 'ukljuceno' : ''} onClick={() => setGlas((x) => !x)} aria-label={glas ? 'Isključi pripovijedanje' : 'Uključi pripovijedanje'} aria-pressed={glas}>
              {glas ? '🔊' : '🔈'}
            </button>
          )}
          <button onClick={() => { setIgra(false); setIndeks((i) => Math.max(-1, i - 1)) }} aria-label="Prethodni">◀</button>
          <button className="glavni" onClick={() => { if (indeks >= tocke.length - 1) setIndeks(0); setIgra((x) => !x) }} aria-label={igra ? 'Pauza' : 'Pokreni'}>
            {igra ? '❚❚' : '▶'}
          </button>
          <button onClick={() => { setIgra(false); setIndeks((i) => Math.min(tocke.length - 1, i + 1)) }} aria-label="Sljedeći">▶▶</button>
        </div>
      </div>
    </div>
  )
}

function KarticaLokaliteta({ t, broj, objave, posjeceno, onOtvori }: { t: Lokalitet; broj: number; objave: Objava[]; posjeceno: boolean; onOtvori: () => void }) {
  // Fotografija: posjetitelja s tog mjesta → vlastita (public/slike/<id>.jpg) → ilustracija
  const [slikaZajednice, setSlikaZajednice] = useState<string | null>(null)
  useEffect(() => {
    let aktivno = true
    citajObjave({ lokalitet: t.id })
      .then((o) => aktivno && setSlikaZajednice(o.find((x) => x.slika)?.slika ?? null))
      .catch(() => {})
    return () => {
      aktivno = false
    }
  }, [t.id])
  const slikaPosjetitelja = slikaZajednice ?? objave.find((o) => o.lokalitetId === t.id && o.slika)?.slika
  const [vlastitaOk, setVlastitaOk] = useState(true)
  const slika = slikaPosjetitelja ?? (vlastitaOk ? `/slike/${t.id}.jpg` : null)

  return (
    <div className="tura-kartica">
      <div className="tura-foto">
        <span className="tura-znacka">ŠTO ĆETE VIDJETI</span>
        {slika ? (
          <img src={slika} alt={t.naziv} onError={() => setVlastitaOk(false)} />
        ) : (
          <span className="tura-ilustracija" dangerouslySetInnerHTML={{ __html: ikonaSvg(t.ikona, 130) }} />
        )}
        {posjeceno && <span className="tura-pecat">✓ PEČAT</span>}
      </div>
      <div className="tura-tekst">
        <h2><span className="tura-broj">{broj}</span>{t.naziv}</h2>
        <p>{t.kratko}</p>
        <div className="tura-savjet">
          <small>DOBRO JE ZNATI</small>
          <strong>{t.savjet}</strong>
        </div>
        <button className="tura-otvori" onClick={onOtvori}>Povijest i pečat ›</button>
      </div>
    </div>
  )
}
