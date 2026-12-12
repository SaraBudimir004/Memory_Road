import { useEffect, useState } from 'react'
import { lokalitet } from '../data/lokaliteti'
import { RADIJUS_M, udaljenost, type Stanje } from '../data/stanje'
import { Ikona } from '../components/Ikona'
import { izdajPecatNaLancu, novcanikTurista, skrati } from '../data/blockchain'
import { citajObjave, obrisiObjavu, objaviNaServer, type ObjavaServer } from '../data/drustveno'
import { useRacun } from '../data/racun'
import { INTERESI, kategorije } from '../data/interesi'
import { posjetMin } from '../data/vrijeme'
import { govori, govorPodrzan, pricaZa, utisaj } from '../data/vodic'
import { IkKamera, IkNatrag, IkSlusalice } from '../components/Ikone'

interface Props {
  id: number
  stanje: Stanje
  demo: boolean
  natragTekst?: string
  onNatrag: () => void
}

type Status =
  | { vrsta: 'miruje' }
  | { vrsta: 'provjera' }
  | { vrsta: 'uspjeh'; poruka: string; lanac?: string }
  | { vrsta: 'greska'; poruka: string }

function citajSliku(f: File): Promise<string> {
  // Smanji sliku na max 900 px da stane u localStorage
  return new Promise((ok, ne) => {
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      ok(c.toDataURL('image/jpeg', 0.75))
    }
    img.onerror = ne
    img.src = URL.createObjectURL(f)
  })
}

function trenutnaLokacija(): Promise<GeolocationPosition> {
  return new Promise((ok, ne) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(ok, ne, { enableHighAccuracy: true, timeout: 10000 })
      : ne(new Error('Geolokacija nije dostupna')),
  )
}

const formatDatum = (iso: string) => new Date(iso).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' })

export function LokalitetEkran({ id, stanje, demo, natragTekst = 'Natrag na rutu', onNatrag }: Props) {
  const l = lokalitet(id)
  const posjeceno = stanje.imaPecat(id)
  const pecat = stanje.pecati.find((p) => p.lokalitetId === id)
  const [fotografija, setFotografija] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>({ vrsta: 'miruje' })
  const [klizac, setKlizac] = useState(50)
  const [opis, setOpis] = useState('')
  const [priloziSliku, setPriloziSliku] = useState(true)
  const [objave, setObjave] = useState<ObjavaServer[] | null>(null) // null = učitava se / server nedostupan
  const [greskaObjave, setGreskaObjave] = useState<string | null>(null)
  const [salje, setSalje] = useState(false)
  const racun = useRacun()
  const [slusa, setSlusa] = useState(false)
  useEffect(() => () => utisaj(), [])
  const primjeri = stanje.objave.filter((o) => o.lokalitetId === id && o.primjer)

  // Zajednički zid: objave svih posjetitelja s backenda
  useEffect(() => {
    let aktivno = true
    citajObjave({ lokalitet: id })
      .then((o) => aktivno && setObjave(o))
      .catch(() => aktivno && setObjave(null))
    return () => {
      aktivno = false
    }
  }, [id])

  // Upis pečata na blockchain preko backenda (backend plaća gas)
  async function upisiNaLanac(): Promise<string> {
    try {
      const r = await izdajPecatNaLancu(novcanikTurista(), id)
      if (r.tx) {
        stanje.potvrdiNaLancu(id, r.tx, r.explorer)
        return `NFT pečat upisan na blockchain (transakcija ${skrati(r.tx)}).`
      }
      return 'Pečat je već na blockchainu.'
    } catch (e) {
      return `Pečat je spremljen lokalno, ali blockchain nije dostupan: ${(e as Error).message}`
    }
  }

  async function ponoviUpis() {
    setStatus({ vrsta: 'provjera' })
    setStatus({ vrsta: 'uspjeh', poruka: 'Pokušaj upisa na blockchain:', lanac: await upisiNaLanac() })
  }

  async function checkIn(f: File) {
    setStatus({ vrsta: 'provjera' })
    try {
      setFotografija(await citajSliku(f))
      // TODO: poslati sliku AI modelu za prepoznavanje (backend) uz popis lokaliteta.
      if (demo) {
        stanje.dodijeliPecat(id, 'demo')
        setStatus({ vrsta: 'uspjeh', poruka: `Prepoznato: ${l.naziv}. Pečat je dodijeljen (demo način).`, lanac: 'Upisujem na blockchain…' })
        const lanac = await upisiNaLanac()
        setStatus({ vrsta: 'uspjeh', poruka: `Prepoznato: ${l.naziv}. Pečat je dodijeljen (demo način).`, lanac })
        return
      }
      const poz = await trenutnaLokacija()
      const d = udaljenost({ lat: poz.coords.latitude, lng: poz.coords.longitude }, l)
      if (d <= RADIJUS_M) {
        stanje.dodijeliPecat(id, 'gps')
        const poruka = `Lokacija potvrđena (${Math.round(d)} m). Pečat je dodijeljen!`
        setStatus({ vrsta: 'uspjeh', poruka, lanac: 'Upisujem na blockchain…' })
        setStatus({ vrsta: 'uspjeh', poruka, lanac: await upisiNaLanac() })
      } else {
        setStatus({ vrsta: 'greska', poruka: `Udaljeni ste ${(d / 1000).toFixed(1)} km od lokaliteta. Priđite bliže (do ${RADIJUS_M} m).` })
      }
    } catch {
      setStatus({ vrsta: 'greska', poruka: 'Nije moguće provjeriti lokaciju. Dopustite pristup lokaciji ili uključite demo način.' })
    }
  }

  async function posalji(e: React.FormEvent) {
    e.preventDefault()
    if (!opis.trim()) return
    setSalje(true)
    setGreskaObjave(null)
    try {
      const o = await objaviNaServer({ lokalitetId: id, opis: opis.trim(), slika: priloziSliku ? fotografija : null })
      setObjave((x) => [o, ...(x ?? [])])
      setOpis('')
    } catch (err) {
      setGreskaObjave((err as Error).message)
    } finally {
      setSalje(false)
    }
  }

  async function obrisi(oid: string) {
    if (!window.confirm('Obrisati ovu objavu? To se ne može poništiti.')) return
    try {
      await obrisiObjavu(oid)
      setObjave((x) => (x ?? []).filter((o) => o.id !== oid))
    } catch (err) {
      setGreskaObjave((err as Error).message)
    }
  }

  const heroSlika = l.nekadSad?.sad ?? objave?.find((o) => o.slika)?.slika ?? null
  const kat = kategorije(id).map((k) => INTERESI.find((x) => x.id === k)?.naziv).filter(Boolean)

  async function slusaj() {
    if (slusa) {
      utisaj()
      setSlusa(false)
      return
    }
    setSlusa(true)
    govori(await pricaZa(l, 'tura'), () => setSlusa(false))
  }

  return (
    <div className="ekran-lokalitet novi">
      <div className="lok-hero">
        {heroSlika ? (
          <img src={heroSlika} alt={l.naziv} />
        ) : (
          <span className="lok-hero-ilustracija"><Ikona tip={l.ikona} velicina={150} /></span>
        )}
        <div className="lok-hero-sjena" aria-hidden="true" />
        <button className="okrugli lok-natrag" onClick={onNatrag} aria-label={natragTekst}><IkNatrag velicina={20} /></button>
        {govorPodrzan() && (
          <button className={`okrugli lok-slusaj ${slusa ? 'ukljuceno' : ''}`} onClick={slusaj} aria-label={slusa ? 'Zaustavi priču' : 'Slušaj priču'} aria-pressed={slusa}>
            <IkSlusalice velicina={20} />
          </button>
        )}
      </div>

      <div className="lok-sadrzaj">
        <header className="lok-naslov">
          <p className="lok-mjesto">{l.mjesto}</p>
          <h1>{l.naziv}</h1>
          <p className="lok-kratko">{l.kratko}</p>
          <div className="lok-oznake">
            {kat.map((k) => <span key={k}>{k}</span>)}
            <span>{posjetMin(id)} min posjet</span>
            {posjeceno && <span className="lok-oznaka-pecat">✓ Pečat {formatDatum(pecat!.datum)}</span>}
          </div>
        </header>

        {/* Check-in */}
        <section className="checkin-novi">
          {posjeceno ? (
            <div className="u-putovnici">
              <p className="uspjeh">✓ Ovaj lokalitet je u vašoj putovnici</p>
              {pecat?.tx ? (
                <p className="lanac">
                  Na blockchainu · transakcija{' '}
                  {pecat.explorer ? <a href={pecat.explorer} target="_blank" rel="noreferrer">{skrati(pecat.tx)}</a> : <code>{skrati(pecat.tx)}</code>}
                </p>
              ) : (
                status.vrsta !== 'provjera' && <button className="gumb" onClick={ponoviUpis}>Upiši pečat na blockchain</button>
              )}
            </div>
          ) : (
            <>
              <label className="gumb glavni veliki">
                <IkKamera /> Fotografiraj i uzmi pečat
                <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && checkIn(e.target.files[0])} />
              </label>
              <p className="napomena centar">Provjeravamo lokaciju {demo ? '(demo način je uključen)' : `(do ${RADIJUS_M} m od lokaliteta)`}.</p>
            </>
          )}
          {status.vrsta === 'provjera' && <p>Prepoznajem lokalitet…</p>}
          {status.vrsta === 'uspjeh' && !posjeceno && <p className="uspjeh">{status.poruka}</p>}
          {status.vrsta === 'uspjeh' && status.lanac && !pecat?.tx && <p className="lanac">{status.lanac}</p>}
          {status.vrsta === 'greska' && <p className="greska">{status.poruka}</p>}
        </section>

      {/* Povijest */}
      <section className="kartica">
        <h2>Povijest</h2>
        <p>{l.povijest}</p>
        <div className="dobro-je-znati">
          <small>Dobro je znati</small>
          <p>{l.savjet}</p>
        </div>
      </section>

      {/* Nekad i sad: klizač između stare i današnje fotografije */}
      <section className="kartica">
        <h2>Nekad i sad</h2>
        <div className="nekad-sad">
          <div className="sloj sad">
            {l.nekadSad ? (
              <img src={l.nekadSad.sad} alt={`${l.naziv} danas`} />
            ) : fotografija ? (
              <img src={fotografija} alt="Vaša fotografija" />
            ) : (
              <span>Danas: vaša fotografija</span>
            )}
            <span className="ns-oznaka desno">{l.nekadSad?.oznakaSad ?? 'Danas'}</span>
          </div>
          <div className="sloj nekad" style={{ clipPath: `inset(0 ${100 - klizac}% 0 0)` }}>
            {l.nekadSad ? (
              <img src={l.nekadSad.nekad} alt={`${l.naziv} nekad`} />
            ) : (
              <span>Stara fotografija<br /><small>(dodati iz arhiva, s navedenim izvorom)</small></span>
            )}
            <span className="ns-oznaka lijevo">{l.nekadSad?.oznakaNekad ?? 'Nekad'}</span>
          </div>
          <div className="klizac-crta" style={{ left: `${klizac}%` }}><span className="klizac-rucka">⇆</span></div>
        </div>
        <input
          className="klizac"
          type="range"
          min={0}
          max={100}
          value={klizac}
          onChange={(e) => setKlizac(Number(e.target.value))}
          aria-label="Usporedba nekad i sad"
        />
        {l.nekadSad && <p className="napomena">{l.nekadSad.opis}</p>}
        {l.nekadSad?.izvor && <p className="izvor">{l.nekadSad.izvor}</p>}
      </section>

      {/* Objave: spremaju se na backend i vide ih svi (i prijatelji na vašem profilu) */}
      <section className="kartica">
        <h2>Objave posjetitelja ({objave?.length ?? 0})</h2>
        {!racun ? (
          <p className="napomena">Prijavite se (gumb Prijava gore desno) da biste objavili fotografiju i opis. Vaši prijatelji će ih vidjeti na vašem profilu.</p>
        ) : !posjeceno ? (
          <p className="napomena">Objaviti mogu samo posjetitelji s pečatom ovog lokaliteta (provjereni posjetitelji).</p>
        ) : (
          <form className="nova-objava" onSubmit={posalji}>
            {fotografija && (
              <label className="prilog">
                <img src={fotografija} alt="Vaša fotografija" />
                <span>
                  <input type="checkbox" checked={priloziSliku} onChange={(e) => setPriloziSliku(e.target.checked)} /> Priloži ovu fotografiju
                </span>
              </label>
            )}
            <label className="gumb mali dodaj-sliku">
              📷 {fotografija ? 'Druga fotografija' : 'Dodaj fotografiju'}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) {
                    setFotografija(await citajSliku(f))
                    setPriloziSliku(true)
                  }
                }}
              />
            </label>
            <textarea
              placeholder="Kratki opis ili savjet (do 200 znakova)"
              value={opis}
              onChange={(e) => setOpis(e.target.value)}
              maxLength={200}
              rows={2}
            />
            <div className="nova-objava-dno">
              <small>{opis.length}/200 · objavljujete kao {racun.avatar} {racun.ime}</small>
              <button className="gumb glavni" type="submit" disabled={!opis.trim() || salje}>{salje ? 'Šaljem…' : 'Objavi'}</button>
            </div>
          </form>
        )}
        {greskaObjave && <p className="greska">{greskaObjave}</p>}

        <ul className="objave">
          {(objave ?? []).map((o) => (
            <li key={o.id} className="objava">
              {o.slika && <img src={o.slika} alt={`Fotografija: ${o.autor?.ime ?? ''}`} />}
              <div>
                <strong>{o.autor?.avatar} {o.autor?.ime}</strong> <small>· {formatDatum(new Date(o.vrijeme).toISOString())}</small>
                <p>{o.opis}</p>
                {racun && o.autor?.adresa.toLowerCase() === racun.adresa.toLowerCase() && (
                  <button className="poveznica mala" onClick={() => obrisi(o.id)}>Obriši</button>
                )}
              </div>
            </li>
          ))}
          {objave === null &&
            primjeri.map((o) => (
              <li key={o.id} className="objava">
                <div>
                  <strong>{o.autor}</strong> <small>· {formatDatum(o.datum)}</small>
                  <p>{o.opis}</p>
                </div>
              </li>
            ))}
          {objave !== null && objave.length === 0 && <li className="napomena">Još nema objava. Budite prvi!</li>}
        </ul>
      </section>
      </div>
    </div>
  )
}
