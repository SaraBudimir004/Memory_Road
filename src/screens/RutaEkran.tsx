import { Suspense, lazy, useCallback, useMemo, useState } from 'react'
import { RUTE, lokalitet } from '../data/lokaliteti'
import type { Stanje } from '../data/stanje'
import { KartaRute } from '../components/KartaRute'
import { Ikona } from '../components/Ikona'
import { NacinVoznje } from './NacinVoznje'
import { BUDZETI, napraviRaspored, sat, trajanjeTekst, type Budzet } from '../data/vrijeme'
import { DEMO_POCETAK, citajIzmjene, kandidati, optimiziraj, spremiIzmjene, ukupnoKm, type Tocka } from '../data/optimizacija'
import { INTERESI, citajInterese, ikonaInteresa, kategorije, rutaPoInteresima, spremiInterese, type Interes } from '../data/interesi'
import { PrilagodiProzor, type NacinPocetka } from '../components/PrilagodiProzor'
import { IkDolje, IkLokacija, IkPlay, IkPrilagodi, IkSlusalice, IkStrelica, IkZatvori } from '../components/Ikone'

const Tura3D = lazy(() => import('../components/Tura3D')) // MapLibre se učitava tek kad zatreba

const km = (x: number) => x.toFixed(1).replace('.', ',')

export function RutaEkran({ stanje, onOdaberi }: { stanje: Stanje; onOdaberi: (id: number) => void }) {
  const [rutaId, setRutaId] = useState(RUTE[0].id)
  const [prikaz, setPrikaz] = useState<'3d' | 'karta'>('3d')
  const [vodic, setVodic] = useState(false)
  const [prilagodi, setPrilagodi] = useState(false)
  const [uredjivanje, setUredjivanje] = useState(false)
  const [izmjene, setIzmjene] = useState(citajIzmjene)
  const [pocetak, setPocetakTocka] = useState<Tocka | null>(null)
  const [nacinPocetka, setNacinPocetka] = useState<NacinPocetka>('ruta')
  const [trazi, setTrazi] = useState(false)
  const [greskaLokacije, setGreskaLokacije] = useState<string | null>(null)
  const [budzet, setBudzet] = useState<Budzet>(BUDZETI[0])
  const [interesi, setInteresiStanje] = useState<Interes[]>(citajInterese)
  const [okolica, setOkolica] = useState(false)
  const [pokreni, setPokreni] = useState(0)
  const setInteresi = (i: Interes[]) => {
    setInteresiStanje(i)
    spremiInterese(i)
  }
  const ruta = RUTE.find((r) => r.id === rutaId)!
  const imaPecat = useCallback((id: number) => stanje.pecati.some((p) => p.lokalitetId === id), [stanje.pecati])
  const odaberi = useCallback((id: number) => onOdaberi(id), [onOdaberi])

  // Personalizacija i izmjene rute
  const personalizirano = interesi.length > 0
  const kljuc = personalizirano ? `${ruta.id}|${[...interesi].sort().join(',')}${okolica ? '|okolica' : ''}` : ruta.id
  const osnovni = useMemo(
    () => (personalizirano ? rutaPoInteresima(ruta, interesi, okolica).map((l) => l.id) : ruta.lokaliteti),
    [personalizirano, ruta, interesi, okolica],
  )
  const ids = izmjene[kljuc] ?? osnovni
  const izmijenjena = !!izmjene[kljuc]
  const odabrani = useMemo(() => ids.map(lokalitet), [ids])
  const sveTocke = useMemo(() => {
    if (pocetak) return optimiziraj(pocetak, odabrani)
    if (personalizirano || izmijenjena) {
      const p = lokalitet(ruta.lokaliteti[0])
      return optimiziraj({ lat: p.lat, lng: p.lng, naziv: p.naziv }, odabrani)
    }
    return odabrani
  }, [pocetak, odabrani, personalizirano, izmijenjena, ruta])
  const raspored = useMemo(() => napraviRaspored(sveTocke, ruta.nacin, budzet, () => 0, budzet.minuta, pocetak), [sveTocke, ruta.nacin, budzet, pocetak])
  const tocke = useMemo(() => (budzet.minuta === null ? sveTocke : raspored.stavke.map((s) => s.lokalitet)), [budzet, sveTocke, raspored])
  const krajevi = useMemo(() => (pocetak ? { start: pocetak } : undefined), [pocetak])
  const linijaKarte = useMemo(
    () => (pocetak ? ([[pocetak.lat, pocetak.lng], ...tocke.map((t) => [t.lat, t.lng])] as [number, number][]) : undefined),
    [pocetak, tocke],
  )
  const dostupni = useMemo(() => kandidati(ruta, ids), [ruta, ids])
  const duzinaKm = ukupnoKm(pocetak, tocke)
  const rutaPrikaz = useMemo(() => {
    if (!personalizirano && !izmijenjena && !pocetak) return ruta
    return {
      ...ruta,
      naslov: personalizirano ? 'RUTA ZA VAS' : 'MOJA RUTA',
      trajanje: `${km(duzinaKm)} km`,
      nacin: duzinaKm > 15 ? ('autom' as const) : ruta.nacin,
    }
  }, [ruta, personalizirano, izmijenjena, pocetak, duzinaKm])

  const naslov = personalizirano ? 'Ruta za vas' : izmijenjena ? 'Moja ruta' : ruta.naziv
  const vremena = useMemo(() => new Map(raspored.stavke.map((s) => [s.lokalitet.id, s])), [raspored])
  const posjeceniNaRuti = tocke.filter((t) => imaPecat(t.id)).length
  const sljedeci = tocke.find((t) => !imaPecat(t.id)) ?? null
  const ostali = tocke.filter((t) => t !== sljedeci)
  const brojFiltera = interesi.length + (budzet.minuta !== null ? 1 : 0) + (pocetak ? 1 : 0)

  function promijeni(novi: number[]) {
    const sve = { ...izmjene, [kljuc]: novi }
    setIzmjene(sve)
    spremiIzmjene(sve)
  }
  function vratiIzvornu() {
    const sve = { ...izmjene }
    delete sve[kljuc]
    setIzmjene(sve)
    spremiIzmjene(sve)
  }

  function postaviPocetak(n: NacinPocetka) {
    setGreskaLokacije(null)
    if (n === 'ruta') {
      setPocetakTocka(null)
      setNacinPocetka('ruta')
    } else if (n === 'demo') {
      setPocetakTocka(DEMO_POCETAK[ruta.id] ?? DEMO_POCETAK.mostar)
      setNacinPocetka('demo')
    } else {
      if (!navigator.geolocation) return setGreskaLokacije('Uređaj ne podržava lokaciju.')
      setTrazi(true)
      navigator.geolocation.getCurrentPosition(
        (p) => {
          setPocetakTocka({ lat: p.coords.latitude, lng: p.coords.longitude, naziv: 'Vi ste ovdje' })
          setNacinPocetka('lokacija')
          setTrazi(false)
        },
        () => {
          setTrazi(false)
          setGreskaLokacije('Lokacija nije dostupna (dopustite pristup; aplikacija mora biti na https ili localhost). Probajte demo lokaciju.')
        },
        { enableHighAccuracy: true, timeout: 10000 },
      )
    }
  }

  function ponisti() {
    setInteresi([])
    setOkolica(false)
    setBudzet(BUDZETI[0])
    postaviPocetak('ruta')
  }

  function pokreniTuru() {
    setPrikaz('3d')
    setPokreni((x) => x + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (vodic) {
    return <NacinVoznje naslov={naslov} tocke={tocke} nacin={rutaPrikaz.nacin} onZatvori={() => setVodic(false)} />
  }

  const oznake: { tekst: string; ukloni: () => void }[] = [
    ...interesi.map((i) => ({ tekst: INTERESI.find((x) => x.id === i)!.naziv, ukloni: () => setInteresi(interesi.filter((x) => x !== i)) })),
    ...(budzet.minuta !== null ? [{ tekst: budzet.naziv, ukloni: () => setBudzet(BUDZETI[0]) }] : []),
    ...(pocetak ? [{ tekst: nacinPocetka === 'demo' ? 'Od demo lokacije' : 'Od vaše lokacije', ukloni: () => postaviPocetak('ruta') }] : []),
  ]

  return (
    <div className="ruta-ekran">
      {/* Karta je glavni sadržaj, kontrole lebde nad njom */}
      <div className="ruta-karta">
        {prikaz === '3d' ? (
          <Suspense fallback={<div className="tura tura-ucitava">Učitavam 3D kartu…</div>}>
            <Tura3D ruta={rutaPrikaz} tocke={tocke} krajevi={krajevi} objave={stanje.objave} bezUvoda pokreni={pokreni} imaPecat={imaPecat} onOtvori={odaberi} />
          </Suspense>
        ) : (
          <KartaRute
            tocke={tocke}
            linija={linijaKarte}
            start={pocetak ?? undefined}
            oznake={pocetak || izmijenjena || personalizirano ? undefined : ruta.oznake}
            isprekidano={ruta.nacin === 'autom'}
            imaPecat={imaPecat}
            onOdaberi={odaberi}
          />
        )}

        <div className="karta-gore">
          <label className="ruta-odabir">
            <span className="nevidljivo">Ruta</span>
            <select value={rutaId} onChange={(e) => { setRutaId(e.target.value); postaviPocetak('ruta') }}>
              {RUTE.map((r) => <option key={r.id} value={r.id}>{r.naziv}</option>)}
            </select>
            <IkDolje velicina={16} />
          </label>
          {oznake.length > 0 && (
            <div className="aktivni-filteri">
              {oznake.map((o) => (
                <button key={o.tekst} onClick={o.ukloni} aria-label={`Ukloni filter ${o.tekst}`}>
                  {o.tekst} <IkZatvori velicina={12} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="karta-gumbi">
          <button className="plutajuci glavni" onClick={() => setPrilagodi(true)} aria-label="Prilagodi rutu">
            <IkPrilagodi />
            {brojFiltera > 0 && <span className="znacka">{brojFiltera}</span>}
          </button>
          <button className={`plutajuci ${pocetak ? 'ukljuceno' : ''}`} onClick={() => postaviPocetak(pocetak ? 'ruta' : 'lokacija')} aria-label={pocetak ? 'Izvorni redoslijed' : 'Kreni od moje lokacije'} aria-pressed={!!pocetak}>
            <IkLokacija />
          </button>
          <button className="plutajuci" onClick={() => setVodic(true)} aria-label="Audio vodič">
            <IkSlusalice />
          </button>
          <button className="plutajuci tekst" onClick={() => setPrikaz((x) => (x === '3d' ? 'karta' : '3d'))} aria-label={prikaz === '3d' ? 'Prebaci na 2D kartu' : 'Prebaci na 3D kartu'}>
            {prikaz === '3d' ? '2D' : '3D'}
          </button>
        </div>
        {trazi && <p className="karta-poruka">Tražim vašu lokaciju…</p>}
        {greskaLokacije && !prilagodi && <p className="karta-poruka greska">{greskaLokacije}</p>}
      </div>

      {/* Donja ploča */}
      <section className="ploca">
        <div className="rucka" aria-hidden="true" />
        <div className="ploca-naslov">
          <div>
            <h1>{naslov}</h1>
            <p>
              {budzet.minuta !== null ? `${tocke.length} od ${sveTocke.length} lokaliteta` : `${tocke.length} lokaliteta`}
              {' · '}{izmijenjena || pocetak || personalizirano ? `${km(duzinaKm)} km` : ruta.trajanje}
              {budzet.minuta !== null && raspored.ukupnoMin > 0 ? ` · oko ${trajanjeTekst(raspored.ukupnoMin)}` : ''}
            </p>
          </div>
          <span className="ploca-pecati">{posjeceniNaRuti} / {tocke.length} pečata</span>
        </div>

        {personalizirano && ids.length === 0 && (
          <p className="napomena">
            U ovom području nema lokaliteta za odabrane interese.{' '}
            <button className="poveznica" onClick={() => setPrilagodi(true)}>Prilagodi rutu</button>
          </p>
        )}

        {sljedeci && !uredjivanje && (
          <button className="sljedeci" onClick={() => odaberi(sljedeci.id)}>
            <span className="sljedeci-broj">{tocke.indexOf(sljedeci) + 1}</span>
            <span className="sljedeci-tekst">
              <small>
                Sljedeće{vremena.get(sljedeci.id) ? ` · ${sat(vremena.get(sljedeci.id)!.dolazak)}` : ''}
                {vremena.get(sljedeci.id)?.putDoMin ? ` · ${trajanjeTekst(vremena.get(sljedeci.id)!.putDoMin)} do tamo` : ''}
              </small>
              <strong>{sljedeci.naziv}</strong>
            </span>
            <IkStrelica velicina={20} />
          </button>
        )}

        <ol className="ploca-popis">
          {(uredjivanje ? tocke : ostali).map((l) => {
            const posjeceno = imaPecat(l.id)
            const v = vremena.get(l.id)
            return (
              <li key={l.id}>
                <button className="ploca-stavka" onClick={() => odaberi(l.id)}>
                  <span className={`mali-broj ${posjeceno ? 'posjeceno' : ''}`}>{posjeceno ? '✓' : tocke.indexOf(l) + 1}</span>
                  <Ikona tip={l.ikona} velicina={30} />
                  <span className="ploca-stavka-tekst">
                    <strong>{l.naziv}</strong>
                    <small>{kategorije(l.id).map(ikonaInteresa).join(' ')} {l.kratko}</small>
                  </span>
                  {v && budzet.minuta !== null && !uredjivanje && <span className="ploca-sat">{sat(v.dolazak)}</span>}
                </button>
                {uredjivanje && (
                  <button className="ukloni" aria-label={`Ukloni ${l.naziv}`} disabled={ids.length <= 1} onClick={() => promijeni(ids.filter((x) => x !== l.id))}>
                    <IkZatvori velicina={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        {raspored.izostavljeni.length > 0 && budzet.minuta !== null && (
          <p className="napomena">Ne stižete: {raspored.izostavljeni.map((l) => l.naziv).join(', ')}</p>
        )}

        {tocke.length > 0 && !uredjivanje && (
          <button className="gumb glavni veliki" onClick={pokreniTuru}>
            <IkPlay /> Pokreni 3D turu
          </button>
        )}

        <div className="ploca-uredi">
          <button className="poveznica" onClick={() => setUredjivanje((x) => !x)}>{uredjivanje ? '✓ Gotovo s uređivanjem' : 'Uredi lokalitete na ruti'}</button>
          {izmijenjena && <button className="poveznica" onClick={vratiIzvornu}>Vrati izvornu rutu</button>}
        </div>

        {uredjivanje && (
          <div className="dodaj-lokalitete">
            <h2>Dodaj lokalitet</h2>
            <ul className="kandidati">
              {dostupni.map(({ l, km: d }) => (
                <li key={l.id}>
                  <Ikona tip={l.ikona} velicina={30} />
                  <span className="ploca-stavka-tekst">
                    <strong>{l.naziv}</strong>
                    <small>{l.mjesto} · {d < 1 ? `${Math.round(d * 1000)} m` : `${km(d)} km`} od rute</small>
                  </span>
                  <button className="gumb glavni mali" onClick={() => promijeni([...ids, l.id])}>Dodaj</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {prilagodi && (
        <PrilagodiProzor
          interesi={interesi}
          setInteresi={setInteresi}
          okolica={okolica}
          setOkolica={setOkolica}
          pjesice={ruta.nacin === 'pjesice'}
          budzet={budzet}
          setBudzet={setBudzet}
          pocetak={nacinPocetka}
          setPocetak={postaviPocetak}
          trazi={trazi}
          greskaLokacije={greskaLokacije}
          raspored={raspored}
          ukupno={sveTocke.length}
          onPonisti={ponisti}
          onZatvori={() => setPrilagodi(false)}
        />
      )}
    </div>
  )
}
