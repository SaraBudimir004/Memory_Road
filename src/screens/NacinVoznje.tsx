import { useEffect, useMemo, useRef, useState } from 'react'
import type { Lokalitet } from '../data/lokaliteti'
import { govori, govorPodrzan, imaHrvatskiGlas, pricaZa, utisaj } from '../data/vodic'
import { Ikona } from '../components/Ikona'

type LatLng = [number, number]

interface Props {
  naslov: string
  tocke: Lokalitet[] // lokaliteti o kojima vodič priča
  nacin: 'pjesice' | 'autom'
  linija?: LatLng[] // ruta za simulaciju (lat, lng); bez nje ravna linija kroz lokalitete
  onZatvori: () => void
}

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Način vožnje: aplikacija preko GPS-a prepozna da se približavate lokalitetu i sama ispriča priču.
export function NacinVoznje({ naslov, tocke, nacin, linija, onZatvori }: Props) {
  const radijus = nacin === 'autom' ? 2 : 0.15 // km: kad početi pričati
  const [pozicija, setPozicija] = useState<{ lat: number; lng: number } | null>(null)
  const [izvor, setIzvor] = useState<'gps' | 'simulacija' | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const [ispricano, setIspricano] = useState<number[]>([])
  const [trenutni, setTrenutni] = useState<{ l: Lokalitet; tekst: string } | null>(null)
  const [govorAktivan, setGovorAktivan] = useState(false)
  const [napredak, setNapredak] = useState(0)
  const zauzet = useRef(false)
  const gpsId = useRef<number | null>(null)
  const simId = useRef<number | null>(null)

  const put = useMemo<LatLng[]>(() => (linija && linija.length > 1 ? linija : tocke.map((t) => [t.lat, t.lng] as LatLng)), [linija, tocke])

  const najblizi = useMemo(() => {
    if (!pozicija) return null
    return tocke
      .filter((t) => !ispricano.includes(t.id))
      .map((t) => ({ t, d: km(pozicija, t) }))
      .sort((a, b) => a.d - b.d)[0] ?? null
  }, [pozicija, tocke, ispricano])

  async function ispricaj(l: Lokalitet, d?: number) {
    if (zauzet.current) return
    zauzet.current = true
    setIspricano((x) => (x.includes(l.id) ? x : [...x, l.id]))
    const tekst = await pricaZa(l, 'voznja', d)
    setTrenutni({ l, tekst })
    setGovorAktivan(true)
    govori(tekst, () => {
      setGovorAktivan(false)
      zauzet.current = false
    })
    if (!govorPodrzan()) zauzet.current = false
  }

  // Automatsko pričanje kad uđete u radijus lokaliteta
  useEffect(() => {
    if (najblizi && najblizi.d <= radijus && !zauzet.current) ispricaj(najblizi.t, najblizi.d)
  }, [najblizi, radijus]) // eslint-disable-line react-hooks/exhaustive-deps

  function zaustaviSve() {
    if (gpsId.current !== null) navigator.geolocation.clearWatch(gpsId.current)
    if (simId.current !== null) clearInterval(simId.current)
    gpsId.current = simId.current = null
  }
  useEffect(() => () => {
    zaustaviSve()
    utisaj()
  }, [])

  function pokreniGps() {
    zaustaviSve()
    setGreska(null)
    if (!navigator.geolocation) return setGreska('Uređaj ne podržava GPS.')
    setIzvor('gps')
    gpsId.current = navigator.geolocation.watchPosition(
      (p) => setPozicija({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setGreska('Lokacija nije dostupna. Dopustite pristup lokaciji (aplikacija mora biti na https ili localhost) ili pokrenite simulaciju.'),
      { enableHighAccuracy: true, maximumAge: 5000 },
    )
  }

  // Simulacija vožnje po ruti (za demo bez stvarne vožnje)
  function pokreniSimulaciju() {
    zaustaviSve()
    setGreska(null)
    setIspricano([])
    setIzvor('simulacija')
    const kum = [0]
    for (let i = 1; i < put.length; i++) kum.push(kum[i - 1] + km({ lat: put[i - 1][0], lng: put[i - 1][1] }, { lat: put[i][0], lng: put[i][1] }))
    const ukupno = kum[kum.length - 1] || 1
    const korakKm = nacin === 'autom' ? 0.25 : 0.02 // po otkucaju (pola sekunde)
    let d = 0
    simId.current = window.setInterval(() => {
      if (zauzet.current) return // pričekaj da vodič završi priču
      d = Math.min(ukupno, d + korakKm)
      let i = 1
      while (i < kum.length - 1 && kum[i] < d) i++
      const u = (d - kum[i - 1]) / Math.max(1e-9, kum[i] - kum[i - 1])
      const a = put[i - 1], b = put[i] ?? a
      setPozicija({ lat: a[0] + (b[0] - a[0]) * u, lng: a[1] + (b[1] - a[1]) * u })
      setNapredak(d / ukupno)
      if (d >= ukupno && simId.current !== null) {
        clearInterval(simId.current)
        simId.current = null
      }
    }, 500)
  }

  return (
    <div className="voznja">
      <header className="voznja-vrh">
        <button className="natrag" onClick={() => { zaustaviSve(); utisaj(); onZatvori() }}>‹ Izlaz</button>
        <span>🚗 Način vožnje</span>
      </header>
      <h1>{naslov}</h1>
      <p className="napomena">Vodič priča sam kad ste unutar {nacin === 'autom' ? '2 km' : '150 m'} od lokaliteta. Ne morate gledati u ekran.</p>

      {!govorPodrzan() && <p className="greska">Ovaj preglednik ne podržava čitanje naglas.</p>}
      {govorPodrzan() && !imaHrvatskiGlas() && (
        <p className="upozorenje">Na uređaju nije pronađen hrvatski glas, pa se koristi zadani. Na Windowsima ga dodajte u Postavke › Vrijeme i jezik › Govor.</p>
      )}

      <div className="voznja-gumbi">
        <button className={`gumb ${izvor === 'gps' ? 'glavni' : ''}`} onClick={pokreniGps}>📍 Koristi GPS</button>
        <button className={`gumb ${izvor === 'simulacija' ? 'glavni' : ''}`} onClick={pokreniSimulaciju}>▶ Simuliraj vožnju</button>
      </div>
      {greska && <p className="greska">{greska}</p>}
      {izvor === 'simulacija' && (
        <div className="tura-traka voznja-traka"><div style={{ width: `${napredak * 100}%` }} /></div>
      )}

      <section className={`voznja-prica ${govorAktivan ? 'govori' : ''}`}>
        {trenutni ? (
          <>
            <div className="voznja-naslov">
              <Ikona tip={trenutni.l.ikona} velicina={56} />
              <div>
                <small>{govorAktivan ? '🔊 Vodič priča' : 'Zadnja priča'}</small>
                <h2>{trenutni.l.naziv}</h2>
              </div>
            </div>
            <p>{trenutni.tekst}</p>
            <div className="voznja-gumbi">
              {govorAktivan ? (
                <button className="gumb" onClick={() => { utisaj(); setGovorAktivan(false); zauzet.current = false }}>⏹ Utišaj</button>
              ) : (
                <button className="gumb" onClick={() => govori(trenutni.tekst)}>🔁 Ponovi</button>
              )}
            </div>
          </>
        ) : (
          <p className="napomena">
            {izvor ? 'Čekam da se približite lokalitetu…' : 'Pokrenite GPS ili simulaciju.'}
          </p>
        )}
      </section>

      {najblizi && (
        <button className="voznja-sljedeci" onClick={() => ispricaj(najblizi.t, najblizi.d)}>
          <span>Sljedeće: <b>{najblizi.t.naziv}</b></span>
          <span className="voznja-km">{najblizi.d.toFixed(1).replace('.', ',')} km</span>
          <small>Dodirnite za priču odmah</small>
        </button>
      )}

      <p className="napomena">Ispričano: {ispricano.length} od {tocke.length}</p>
    </div>
  )
}
