import { useEffect, useState } from 'react'
import { LOKALITETI, lokalitet } from '../data/lokaliteti'
import { citajObjave, type ObjavaServer } from '../data/drustveno'
import { Ikona } from './Ikona'
import { IkZatvori } from './Ikone'

export interface PecatPrikaz {
  lokalitetId: number
  vrijeme: number // ms
}

const datum = (ms: number) => new Date(ms).toLocaleDateString('hr-HR')

interface Props {
  pecati: PecatPrikaz[]
  sviLokaliteti?: boolean // prikaži i neposjećene (vlastita putovnica)
  adresa?: string // čije fotografije prikazati na klik
  ime?: string
  onOtvoriLokalitet?: (id: number) => void
}

// Pečati u starom stilu (dvostruki obrub, ilustracija, datum); klik otvara fotografije s tog lokaliteta
export function PecatiMreza({ pecati, sviLokaliteti, adresa, ime, onOtvoriLokalitet }: Props) {
  const [otvoren, setOtvoren] = useState<number | null>(null)
  const ids = sviLokaliteti ? LOKALITETI.map((l) => l.id) : pecati.map((p) => p.lokalitetId)
  const redoslijed = sviLokaliteti
    ? [...ids].sort((a, b) => Number(!pecati.some((p) => p.lokalitetId === a)) - Number(!pecati.some((p) => p.lokalitetId === b)))
    : ids

  return (
    <>
      <div className="pecati pecati-mreza">
        {redoslijed.map((id, i) => {
          const l = lokalitet(id)
          const p = pecati.find((x) => x.lokalitetId === id)
          return (
            <button
              key={id}
              className={`pecat ${p ? 'osvojen' : 'zakljucan'}`}
              style={p ? { transform: `rotate(${[-6, 4, -3, 5, -2, 3][i % 6]}deg)` } : undefined}
              onClick={() => (p ? setOtvoren(id) : onOtvoriLokalitet?.(id))}
              aria-label={p ? `${l.naziv}: prikaži fotografije` : `${l.naziv}: nije posjećen`}
            >
              <Ikona tip={l.ikona} velicina={36} />
              <b>{l.naziv}</b>
              <small>{p ? datum(p.vrijeme) : 'nije posjećen'}</small>
            </button>
          )
        })}
      </div>
      {otvoren !== null && (
        <FotografijePecata
          lokalitetId={otvoren}
          adresa={adresa}
          ime={ime}
          vrijeme={pecati.find((p) => p.lokalitetId === otvoren)?.vrijeme}
          onOtvoriLokalitet={onOtvoriLokalitet}
          onZatvori={() => setOtvoren(null)}
        />
      )}
    </>
  )
}

function FotografijePecata({
  lokalitetId,
  adresa,
  ime,
  vrijeme,
  onOtvoriLokalitet,
  onZatvori,
}: {
  lokalitetId: number
  adresa?: string
  ime?: string
  vrijeme?: number
  onOtvoriLokalitet?: (id: number) => void
  onZatvori: () => void
}) {
  const l = lokalitet(lokalitetId)
  const [objave, setObjave] = useState<ObjavaServer[] | null>(adresa ? null : [])
  const [indeks, setIndeks] = useState(0)

  useEffect(() => {
    if (!adresa) return
    citajObjave({ autor: adresa, lokalitet: lokalitetId })
      .then((o) => setObjave(o.filter((x) => x.lokalitetId === lokalitetId)))
      .catch(() => setObjave([]))
  }, [adresa, lokalitetId])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onZatvori()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onZatvori])

  const sSlikom = (objave ?? []).filter((o) => o.slika)
  const trenutna = sSlikom[indeks]

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={`Fotografije: ${l.naziv}`} onClick={onZatvori}>
      <div className="modal-sadrzaj foto-pecata" onClick={(e) => e.stopPropagation()}>
        <button className="okrugli foto-zatvori" onClick={onZatvori} aria-label="Zatvori"><IkZatvori velicina={18} /></button>
        {objave === null ? (
          <p className="napomena">Učitavam fotografije…</p>
        ) : trenutna ? (
          <>
            <img src={trenutna.slika!} alt={`${l.naziv}: fotografija`} />
            {sSlikom.length > 1 && (
              <div className="foto-listanje">
                <button className="gumb mali" disabled={indeks === 0} onClick={() => setIndeks((x) => x - 1)}>‹</button>
                <span>{indeks + 1} / {sSlikom.length}</span>
                <button className="gumb mali" disabled={indeks >= sSlikom.length - 1} onClick={() => setIndeks((x) => x + 1)}>›</button>
              </div>
            )}
            <p>{trenutna.opis}</p>
          </>
        ) : (
          <div className="foto-prazno">
            <Ikona tip={l.ikona} velicina={90} />
            <p>{ime ? `${ime} još nema fotografiju s ovog mjesta.` : 'Još nemate fotografiju s ovog mjesta.'}</p>
          </div>
        )}
        <h2>{l.naziv}</h2>
        <small className="napomena">
          {l.mjesto}
          {vrijeme ? ` · pečat ${new Date(vrijeme).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
        </small>
        {onOtvoriLokalitet && (
          <button className="gumb" onClick={() => onOtvoriLokalitet(lokalitetId)}>
            {!adresa || sSlikom.length === 0 ? 'Otvori lokalitet' : 'Otvori lokalitet i objave'}
          </button>
        )}
      </div>
    </div>
  )
}
