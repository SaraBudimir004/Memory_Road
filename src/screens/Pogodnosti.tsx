import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import PARTNERI from '../data/partneri.json'
import { lokalitet } from '../data/lokaliteti'
import {
  bonUUrl,
  citajIskoristenja,
  citajPutovnicu,
  iskoristiBon,
  novcanikTurista,
  potpisiBon,
  skrati,
  type Iskoristenje,
  type IskoristenjeOdgovor,
  type PotpisaniBon,
} from '../data/blockchain'
import { Ikona } from '../components/Ikona'
import { Trgovina } from './Trgovina'

type Partner = (typeof PARTNERI)[number]
type Ponuda = Partner['pogodnosti'][number]

interface Aktivni {
  partner: Partner
  ponuda: Ponuda
  bon: PotpisaniBon
  qr: string
  url: string
}

export function Pogodnosti({ onPrijava }: { onPrijava: () => void }) {
  const [kartica, setKartica] = useState<'partneri' | 'trgovina'>('partneri')
  const adresa = novcanikTurista()
  const [bodovi, setBodovi] = useState<number | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const [aktivni, setAktivni] = useState<Aktivni | null>(null)
  const [potvrda, setPotvrda] = useState<IskoristenjeOdgovor | null>(null)
  const [radi, setRadi] = useState(false)
  const [povijest, setPovijest] = useState<Iskoristenje[]>([])
  const [osvjezi, setOsvjezi] = useState(0)

  useEffect(() => {
    let aktivno = true
    citajPutovnicu(adresa)
      .then((p) => aktivno && (setBodovi(Number(p.bodovi)), setGreska(null)))
      .catch((e: Error) => aktivno && setGreska(e.message))
    citajIskoristenja(adresa)
      .then((h) => aktivno && setPovijest(h))
      .catch(() => {})
    return () => {
      aktivno = false
    }
  }, [adresa, osvjezi])

  async function generiraj(partner: Partner, ponuda: Ponuda) {
    setGreska(null)
    setPotvrda(null)
    try {
      const bon = await potpisiBon(partner.adresa, ponuda.bodova, ponuda.opis)
      const url = bonUUrl(bon)
      const qr = await QRCode.toDataURL(url, { margin: 1, width: 260, errorCorrectionLevel: 'L' })
      setAktivni({ partner, ponuda, bon, qr, url })
    } catch (e) {
      setGreska((e as Error).message)
    }
  }

  async function potvrdiDemo() {
    if (!aktivni) return
    setRadi(true)
    try {
      setPotvrda(await iskoristiBon(aktivni.bon))
      setOsvjezi((x) => x + 1)
    } catch (e) {
      setGreska((e as Error).message)
    } finally {
      setRadi(false)
    }
  }

  return (
    <div className="ekran">
      <header className="pogodnosti-zaglavlje">
        <p>Zajednički program vjernosti</p>
        <h1>Pogodnosti</h1>
        <div className="bodovi-velik">
          <b>{bodovi ?? '–'}</b>
          <span>bodova</span>
        </div>
        <small>10 bodova za svaki pečat · vrijedi kod svih partnera</small>
      </header>
      {greska && <p className="greska">{greska}</p>}

      <div className="tabovi profil-tabovi pogodnosti-tabovi">
        <button className={kartica === 'partneri' ? 'aktivan' : ''} onClick={() => setKartica('partneri')}>🤝 Kod partnera</button>
        <button className={kartica === 'trgovina' ? 'aktivan' : ''} onClick={() => setKartica('trgovina')}>🛍️ Za profil</button>
      </div>

      {kartica === 'trgovina' ? (
        <Trgovina onPrijava={onPrijava} onPromjenaBodova={() => setOsvjezi((x) => x + 1)} />
      ) : (
      <>

      <p className="napomena oznaka-primjer">Partneri u nastavku su izmišljeni primjeri za demo.</p>
      <div className="partneri">
        {PARTNERI.map((p) => {
          const l = lokalitet(p.lokalitetId)
          return (
            <section key={p.id} className="kartica partner">
              <div className="partner-zaglavlje">
                <Ikona tip={l.ikona} velicina={40} />
                <div>
                  <strong>{p.naziv}</strong>
                  <small>{p.vrsta} · {p.mjesto}</small>
                </div>
              </div>
              <ul className="ponude">
                {p.pogodnosti.map((x) => {
                  const dovoljno = bodovi !== null && bodovi >= x.bodova
                  return (
                    <li key={x.id}>
                      <span>{x.opis}</span>
                      <button className="gumb glavni mali" disabled={!dovoljno} onClick={() => generiraj(p, x)}>
                        {x.bodova} bod.
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      {povijest.length > 0 && (
        <section className="kartica">
          <h2>Iskorišteno</h2>
          <ul className="povijest">
            {povijest.map((h) => (
              <li key={h.tx}>
                <span>
                  <strong>{h.pogodnost}</strong>
                  <small>{h.partner}</small>
                </span>
                <span className="povijest-desno">
                  −{h.iznos}
                  <small>⛓ {h.explorer ? <a href={h.explorer} target="_blank" rel="noreferrer">{skrati(h.tx)}</a> : skrati(h.tx)}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      </>
      )}

      {aktivni && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setAktivni(null)}>
          <div className="modal-sadrzaj" onClick={(e) => e.stopPropagation()}>
            {potvrda ? (
              <>
                <div className="potvrda-ikona">✓</div>
                <h2>Pogodnost iskorištena!</h2>
                <p><strong>{potvrda.pogodnost}</strong><br />{potvrda.partner}</p>
                <p className="lanac">
                  ⛓ Zapisano na blockchainu · {potvrda.explorer ? <a href={potvrda.explorer} target="_blank" rel="noreferrer">{skrati(potvrda.tx)}</a> : <code>{skrati(potvrda.tx)}</code>}
                </p>
                <p>Preostalo bodova: <b>{potvrda.bodovi}</b></p>
                <button className="gumb" onClick={() => setAktivni(null)}>Zatvori</button>
              </>
            ) : (
              <>
                <h2>Pokažite QR partneru</h2>
                <p><strong>{aktivni.ponuda.opis}</strong><br />{aktivni.partner.naziv} · {aktivni.ponuda.bodova} bodova</p>
                <img className="qr" src={aktivni.qr} alt="QR kod bona" />
                <p className="napomena">
                  Bon je potpisan vašim novčanikom ({skrati(adresa)}) i vrijedi 30 minuta. Partner ga skenira kamerom mobitela i potvrđuje. Vi ne plaćate nikakvu naknadu.
                </p>
                <button className="gumb glavni" disabled={radi} onClick={potvrdiDemo}>
                  {radi ? 'Upisujem na blockchain…' : 'Potvrdi kao partner (demo)'}
                </button>
                <button className="gumb" onClick={() => setAktivni(null)}>Odustani</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
