import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { GRADOVI, type Ruta } from '../data/lokaliteti'
import { formatTrajanje, izracunajRutu, mjestaUzPut, type PlanRute } from '../data/planer'
import type { Stanje } from '../data/stanje'
import { KartaRute } from '../components/KartaRute'
import { Ikona } from '../components/Ikona'
import { NacinVoznje } from './NacinVoznje'
import { INTERESI, citajInterese, ikonaInteresa, kategorije, podudaranje, spremiInterese, type Interes } from '../data/interesi'
import { PrilagodiProzor } from '../components/PrilagodiProzor'
import { IkPlay, IkPrilagodi, IkSlusalice, IkZatvori } from '../components/Ikone'
import { BUDZETI, rasporedUzPut, trajanjeTekst } from '../data/vrijeme'

const ODMACI = [5, 10, 20]
const Tura3D = lazy(() => import('../components/Tura3D'))

export function Planer({ stanje, onOdaberi }: { stanje: Stanje; onOdaberi: (id: number) => void }) {
  const [odId, setOdId] = useState('sarajevo')
  const [doId, setDoId] = useState('mostar')
  const [odmak, setOdmak] = useState(10)
  const [plan, setPlan] = useState<PlanRute | null>(null)
  const [ucitava, setUcitava] = useState(false)
  const [prikaz, setPrikaz] = useState<'3d' | 'karta'>('3d')
  const [voznja, setVoznja] = useState(false)
  const [prilagodi, setPrilagodi] = useState(false)
  const [pokreni, setPokreni] = useState(0)

  const od = GRADOVI.find((g) => g.id === odId)!
  const d = GRADOVI.find((g) => g.id === doId)!

  useEffect(() => {
    if (odId === doId) return
    let aktivno = true
    setUcitava(true)
    izracunajRutu(od, d).then((p) => {
      if (aktivno) {
        setPlan(p)
        setUcitava(false)
      }
    })
    return () => {
      aktivno = false
    }
  }, [odId, doId]) // eslint-disable-line react-hooks/exhaustive-deps

  const [interesi, setInteresiStanje] = useState<Interes[]>(citajInterese)
  const setInteresi = (i: Interes[]) => {
    setInteresiStanje(i)
    spremiInterese(i)
  }
  // Uz odabrane interese ostaju samo mjesta koja im odgovaraju
  const sviUzPutMjesta = useMemo(
    () => (plan ? mjestaUzPut(plan.linija, odmak).filter((m) => !interesi.length || podudaranje(m.lokalitet.id, interesi) > 0) : []),
    [plan, odmak, interesi],
  )
  const [budzet, setBudzet] = useState(BUDZETI[0])
  const voznjaMin = plan ? (plan.minuta ?? Math.round((plan.km / 60) * 60)) : 0
  const raspored = useMemo(
    () => (plan ? rasporedUzPut(sviUzPutMjesta, voznjaMin, plan.km, budzet) : null),
    [plan, sviUzPutMjesta, voznjaMin, budzet],
  )
  // Uz vremensko ograničenje ostaju samo lokaliteti koji stanu u raspored
  const mjesta = useMemo(() => {
    if (budzet.minuta === null || !raspored) return sviUzPutMjesta
    const ids = new Set(raspored.stavke.map((x) => x.lokalitet.id))
    return sviUzPutMjesta.filter((m) => ids.has(m.lokalitet.id))
  }, [budzet, raspored, sviUzPutMjesta])
  // Grupiranje po mjestu (npr. svi lokaliteti u Mostaru = jedno zaustavljanje)
  const stanice = useMemo(() => {
    const g: { mjesto: string; odPolaskaKm: number; stavke: typeof mjesta }[] = []
    for (const m of mjesta) {
      const s = g.find((x) => x.mjesto === m.lokalitet.mjesto)
      if (s) s.stavke.push(m)
      else g.push({ mjesto: m.lokalitet.mjesto, odPolaskaKm: m.odPolaskaKm, stavke: [m] })
    }
    return g.sort((a, b) => a.odPolaskaKm - b.odPolaskaKm)
  }, [mjesta])
  const tocke = useMemo(
    () =>
      stanice.map((s) => {
        const prvi = s.stavke[0].lokalitet
        return s.stavke.length > 1 ? { ...prvi, naziv: `${s.mjesto} (${s.stavke.length})` } : prvi
      }),
    [stanice],
  )
  const oznake2D = useMemo(
    () => Object.fromEntries(tocke.map((t, i) => [t.id, (i % 2 ? [-75, -45] : [75, -45]) as [number, number]])),
    [tocke],
  )
  // Podaci za 3D turu: svi lokaliteti uz put redom, gotova cestovna geometrija
  const sviUzPut = useMemo(() => mjesta.map((m) => m.lokalitet), [mjesta])
  const linija3D = useMemo(() => plan?.linija.map(([lat, lng]) => [lng, lat] as [number, number]), [plan])
  const ruta3D = useMemo<Ruta>(
    () => ({
      id: `${odId}-${doId}`,
      naziv: `${od.naziv} → ${d.naziv}`,
      naslov: `${od.naziv.toUpperCase()} → ${d.naziv.toUpperCase()}`,
      nacin: 'autom',
      trajanje: plan ? `${Math.round(plan.km)} km${plan.minuta ? ` · ${formatTrajanje(plan.minuta)} vožnje` : ''}` : '',
      lokaliteti: sviUzPut.map((l) => l.id),
      oznake: {},
    }),
    [odId, doId, od, d, plan, sviUzPut],
  )
  const krajevi = useMemo(() => ({ start: od, cilj: d }), [od, d])
  const imaPecat = useCallback((id: number) => stanje.pecati.some((p) => p.lokalitetId === id), [stanje.pecati])
  const zamijeni = () => {
    setOdId(doId)
    setDoId(odId)
  }

  if (voznja && plan) {
    return (
      <NacinVoznje
        naslov={`${od.naziv} → ${d.naziv}`}
        tocke={sviUzPutMjesta.map((m) => m.lokalitet)}
        nacin="autom"
        linija={plan.linija}
        onZatvori={() => setVoznja(false)}
      />
    )
  }

  const isti = odId === doId
  const spremno = !!plan && !isti && !ucitava
  const posjeceno = sviUzPut.filter((l) => imaPecat(l.id)).length
  const brojFiltera = interesi.length + (budzet.minuta !== null ? 1 : 0) + (odmak !== 10 ? 1 : 0)
  const oznake: { tekst: string; ukloni: () => void }[] = [
    ...interesi.map((i) => ({ tekst: INTERESI.find((x) => x.id === i)!.naziv, ukloni: () => setInteresi(interesi.filter((x) => x !== i)) })),
    ...(budzet.minuta !== null ? [{ tekst: budzet.naziv, ukloni: () => setBudzet(BUDZETI[0]) }] : []),
    ...(odmak !== 10 ? [{ tekst: `do ${odmak} km od ceste`, ukloni: () => setOdmak(10) }] : []),
  ]
  const ponisti = () => {
    setInteresi([])
    setBudzet(BUDZETI[0])
    setOdmak(10)
  }
  const pokreniTuru = () => {
    setPrikaz('3d')
    setPokreni((x) => x + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="ruta-ekran">
      {/* Karta je glavni sadržaj, kontrole lebde nad njom */}
      <div className="ruta-karta">
        {isti ? (
          <div className="tura tura-ucitava">Odaberite dva različita grada.</div>
        ) : prikaz === '3d' ? (
          spremno ? (
            <Suspense fallback={<div className="tura tura-ucitava">Učitavam 3D kartu…</div>}>
              <Tura3D
                ruta={ruta3D}
                tocke={sviUzPut}
                linija={linija3D}
                krajevi={krajevi}
                objave={stanje.objave}
                bezUvoda
                pokreni={pokreni}
                imaPecat={imaPecat}
                onOtvori={onOdaberi}
              />
            </Suspense>
          ) : (
            <div className="tura tura-ucitava">Računam rutu…</div>
          )
        ) : (
          <KartaRute tocke={tocke} linija={plan?.linija} oznake={oznake2D} start={od} cilj={d} imaPecat={imaPecat} onOdaberi={onOdaberi} />
        )}

        <div className="karta-gore">
          <div className="planer-gradovi">
            <label>
              <span className="nevidljivo">Od</span>
              <select value={odId} onChange={(e) => setOdId(e.target.value)} aria-label="Polazište">
                {GRADOVI.map((g) => <option key={g.id} value={g.id}>{g.naziv}</option>)}
              </select>
            </label>
            <button onClick={zamijeni} aria-label="Zamijeni polazište i odredište">⇄</button>
            <label>
              <span className="nevidljivo">Do</span>
              <select value={doId} onChange={(e) => setDoId(e.target.value)} aria-label="Odredište">
                {GRADOVI.map((g) => <option key={g.id} value={g.id}>{g.naziv}</option>)}
              </select>
            </label>
          </div>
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
          <button className="plutajuci glavni" onClick={() => setPrilagodi(true)} aria-label="Prilagodi putovanje">
            <IkPrilagodi />
            {brojFiltera > 0 && <span className="znacka">{brojFiltera}</span>}
          </button>
          <button className="plutajuci" onClick={() => setVoznja(true)} disabled={!spremno} aria-label="Audio vodič za vožnju">
            <IkSlusalice />
          </button>
          <button className="plutajuci tekst" onClick={() => setPrikaz((x) => (x === '3d' ? 'karta' : '3d'))} aria-label={prikaz === '3d' ? 'Prebaci na 2D kartu' : 'Prebaci na 3D kartu'}>
            {prikaz === '3d' ? '2D' : '3D'}
          </button>
        </div>
      </div>

      {/* Donja ploča */}
      <section className="ploca">
        <div className="rucka" aria-hidden="true" />
        <div className="ploca-naslov">
          <div>
            <h1>{od.naziv} → {d.naziv}</h1>
            <p>
              {isti
                ? 'Odaberite dva različita grada.'
                : !spremno
                  ? 'Računam rutu…'
                  : `${Math.round(plan!.km)} km${plan!.minuta ? ` · ${formatTrajanje(plan!.minuta)} vožnje` : ''} · ${stanice.length} zaustavljanja`}
              {spremno && budzet.minuta !== null && raspored && raspored.ukupnoMin > 0 ? ` · oko ${trajanjeTekst(raspored.ukupnoMin)}` : ''}
            </p>
          </div>
          {spremno && <span className="ploca-pecati">{posjeceno} / {sviUzPut.length} pečata</span>}
        </div>

        {plan?.priblizno && <p className="napomena">Routing servis nije dostupan: prikazana je približna (ravna) ruta.</p>}
        {spremno && budzet.minuta !== null && budzet.minuta < voznjaMin && (
          <p className="napomena">Samo vožnja traje oko {trajanjeTekst(voznjaMin)}, dulje od odabranog vremena.</p>
        )}

        <ol className="planer-stanice">
          {stanice.map((st, i) => (
            <li key={st.mjesto}>
              <div className="planer-stanica-vrh">
                <span className="mali-broj">{i + 1}</span>
                <strong>{st.mjesto}</strong>
                <small>{Math.round(st.odPolaskaKm)} km od polaska</small>
              </div>
              <ul className="ploca-popis">
                {st.stavke.map((m) => {
                  const ima = imaPecat(m.lokalitet.id)
                  return (
                    <li key={m.lokalitet.id}>
                      <button className="ploca-stavka" onClick={() => onOdaberi(m.lokalitet.id)}>
                        <Ikona tip={m.lokalitet.ikona} velicina={30} />
                        <span className="ploca-stavka-tekst">
                          <strong>{m.lokalitet.naziv}</strong>
                          <small>
                            {kategorije(m.lokalitet.id).map(ikonaInteresa).join(' ')} {m.odCesteKm >= 1 ? `${m.odCesteKm.toFixed(0)} km skretanja` : 'uz cestu'}
                          </small>
                        </span>
                        {ima && <span className="planer-pecat">✓</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ol>
        {spremno && mjesta.length === 0 && (
          <p className="napomena">
            Nema lokaliteta uz ovu rutu za odabrane filtere.{' '}
            <button className="poveznica" onClick={() => setPrilagodi(true)}>Prilagodi putovanje</button>
          </p>
        )}
        {raspored && budzet.minuta !== null && raspored.izostavljeni.length > 0 && (
          <p className="napomena">Ne stižete: {raspored.izostavljeni.map((l) => l.naziv).join(', ')}</p>
        )}

        {spremno && sviUzPut.length > 0 && (
          <button className="gumb glavni veliki" onClick={pokreniTuru}>
            <IkPlay /> Pokreni 3D turu
          </button>
        )}
      </section>

      {prilagodi && raspored && (
        <PrilagodiProzor
          naslov="Prilagodi putovanje"
          interesi={interesi}
          setInteresi={setInteresi}
          okolica={false}
          setOkolica={() => {}}
          pjesice={false}
          budzet={budzet}
          setBudzet={setBudzet}
          napomena={budzet.minuta !== null ? `Uključena je vožnja od oko ${trajanjeTekst(voznjaMin)}.` : undefined}
          dodatak={
            <div className="prilagodi-dio">
              <h3>Koliko daleko od ceste</h3>
              <div className="mreza-vremena">
                {ODMACI.map((k) => (
                  <button key={k} className={k === odmak ? 'aktivan' : ''} aria-pressed={k === odmak} onClick={() => setOdmak(k)}>
                    do {k} km
                  </button>
                ))}
              </div>
            </div>
          }
          raspored={raspored}
          ukupno={sviUzPutMjesta.length}
          onPonisti={ponisti}
          onZatvori={() => setPrilagodi(false)}
        />
      )}
    </div>
  )
}
