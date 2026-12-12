import { useEffect, useState } from 'react'
import { useRacun } from '../data/racun'
import { citajPutovnicu, novcanikTurista } from '../data/blockchain'
import { citajPrijatelje } from '../data/drustveno'
import { razina } from '../data/razine'
import { IkOsoba } from '../components/Ikone'
import { klasaOkvira, klasaPozadine, titula } from '../data/trgovina'
import type { Stanje } from '../data/stanje'
import { Putovnica } from './Putovnica'
import { Prijatelji } from './Prijatelji'
import { Skupine } from './Skupine'

type Kartica = 'putovnica' | 'prijatelji' | 'skupine'

interface Props {
  stanje: Stanje
  demo: boolean
  setDemo: (v: boolean) => void
  kartica: Kartica
  setKartica: (k: Kartica) => void
  onPrijava: (k?: 'prijava' | 'registracija') => void
  onOtvoriSkupinu: (id: string) => void
  onOtvoriKorisnika: (adresa: string) => void
  onOtvoriLokalitet: (id: number) => void
}

export function Profil({ stanje, demo, setDemo, kartica, setKartica, onPrijava, onOtvoriSkupinu, onOtvoriKorisnika, onOtvoriLokalitet }: Props) {
  const racun = useRacun()
  const [bodovi, setBodovi] = useState<string>('–')
  const [prijatelja, setPrijatelja] = useState<number | null>(null)
  useEffect(() => {
    citajPutovnicu(novcanikTurista()).then((p) => setBodovi(p.bodovi)).catch(() => {})
    if (racun) citajPrijatelje().then((p) => setPrijatelja(p.prijatelji.length)).catch(() => {})
  }, [racun, stanje.pecati.length])

  return (
    <div className="ekran">
      {racun ? (
        <header className={`profil-zaglavlje ${klasaPozadine(racun.opremljeno)}`}>
          <span className={`avatar velik ${klasaOkvira(racun.opremljeno)}`}>{racun.avatar}</span>
          <div>
            <h1>{racun.ime}</h1>
            {titula(racun.opremljeno) && <span className="titula">{titula(racun.opremljeno)}</span>}
            <p>@{racun.korisnickoIme} · {razina(stanje.pecati.length).naziv}</p>
            <button className="poveznica mala" onClick={() => onOtvoriKorisnika(racun.adresa)}>Kako me vide prijatelji</button>
          </div>
        </header>
      ) : (
        <section className="kartica gost-kartica">
          <span className="avatar velik"><IkOsoba velicina={30} /></span>
          <div>
            <h2>Koristite aplikaciju kao gost</h2>
            <p className="napomena">Pečati se skupljaju i bez računa. Prijavite se za prijatelje, skupine i pristup s drugih uređaja.</p>
            <div className="gost-gumbi">
              <button className="gumb glavni" onClick={() => onPrijava('prijava')}>Prijava</button>
              <button className="gumb" onClick={() => onPrijava('registracija')}>Novi korisnik</button>
            </div>
          </div>
        </section>
      )}

      <div className="profil-brojke">
        <div><b>{stanje.pecati.length}</b><small>pečata</small></div>
        <div><b>{bodovi}</b><small>bodova</small></div>
        <div><b>{racun ? (prijatelja ?? '–') : '–'}</b><small>prijatelja</small></div>
      </div>

      <div className="tabovi profil-tabovi">
        {(['putovnica', 'prijatelji', 'skupine'] as const).map((t) => (
          <button key={t} className={kartica === t ? 'aktivan' : ''} onClick={() => setKartica(t)}>
            {t === 'putovnica' ? 'Putovnica' : t === 'prijatelji' ? 'Prijatelji' : 'Skupine'}
          </button>
        ))}
      </div>

      {kartica === 'putovnica' && <Putovnica stanje={stanje} demo={demo} setDemo={setDemo} ugradeno onOtvoriLokalitet={onOtvoriLokalitet} />}
      {kartica !== 'putovnica' &&
        (racun ? (
          kartica === 'prijatelji' ? <Prijatelji onOtvori={onOtvoriKorisnika} /> : <Skupine onOtvori={onOtvoriSkupinu} />
        ) : (
          <div className="kartica zakljucano">
            <p>🔒 {kartica === 'prijatelji' ? 'Prijatelji su' : 'Skupine su'} dostupne prijavljenim korisnicima.</p>
            <button className="gumb glavni" onClick={() => onPrijava('prijava')}>Prijava</button>
          </div>
        ))}
    </div>
  )
}
