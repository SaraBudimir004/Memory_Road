import { useCallback, useEffect, useState } from 'react'
import { useStanje } from './data/stanje'
import { Pocetna } from './screens/Pocetna'
import { RutaEkran } from './screens/RutaEkran'
import { LokalitetEkran } from './screens/LokalitetEkran'
import { Profil } from './screens/Profil'
import { SkupinaEkran } from './screens/SkupinaEkran'
import { ProfilKorisnika } from './screens/ProfilKorisnika'
import { Planer } from './screens/Planer'
import { Pogodnosti } from './screens/Pogodnosti'
import { PartnerPotvrda } from './screens/PartnerPotvrda'
import { bonIzUrla, citajPutovnicu, novcanikTurista } from './data/blockchain'
import { GornjaTraka } from './components/GornjaTraka'
import { IkAuto, IkKarta, IkKompas, IkOsoba, IkPoklon } from './components/Ikone'
import { PrijavaProzor } from './components/PrijavaProzor'

type Pogled =
  | { ekran: 'pocetna' }
  | { ekran: 'ruta' }
  | { ekran: 'planer' }
  | { ekran: 'lokalitet'; id: number; natrag: 'ruta' | 'planer' | 'skupina' | 'profil'; skupinaId?: string }
  | { ekran: 'profil' }
  | { ekran: 'skupina'; id: string }
  | { ekran: 'korisnik'; adresa: string; natrag: Pogled }
  | { ekran: 'pogodnosti' }

export default function App() {
  const stanje = useStanje()
  const [pogled, setPogled] = useState<Pogled>({ ekran: 'pocetna' })
  const [bon, setBon] = useState(bonIzUrla) // partner je skenirao QR bona
  const [profilKartica, setProfilKartica] = useState<'putovnica' | 'prijatelji' | 'skupine'>('putovnica')
  const [prijava, setPrijava] = useState<null | 'prijava' | 'registracija'>(null)
  const zatvoriPrijavu = useCallback(() => setPrijava(null), [])
  const { sinkroniziraj } = stanje

  // Pečati s blockchaina su izvor istine (npr. nakon prijave na drugom uređaju)
  useEffect(() => {
    citajPutovnicu(novcanikTurista())
      .then((p) => sinkroniziraj(p.pecati))
      .catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [demo, setDemo] = useState(() => {
    try {
      return localStorage.getItem('msp.demo') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('msp.demo', demo ? '1' : '0')
    } catch {
      /* nema spremanja */
    }
  }, [demo])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pogled])

  const otvoriLokalitet = useCallback((id: number) => setPogled({ ekran: 'lokalitet', id, natrag: 'ruta' }), [])
  const otvoriIzPlanera = useCallback((id: number) => setPogled({ ekran: 'lokalitet', id, natrag: 'planer' }), [])

  if (bon) {
    return (
      <div className="aplikacija">
        <PartnerPotvrda
          bon={bon}
          onZatvori={() => {
            history.replaceState(null, '', location.pathname)
            setBon(null)
          }}
        />
      </div>
    )
  }

  return (
    <div className="aplikacija">
      <GornjaTraka onPrijava={() => setPrijava('prijava')} onProfil={() => setPogled({ ekran: 'profil' })} />
      {prijava && <PrijavaProzor pocetna={prijava} onZatvori={zatvoriPrijavu} />}
      <main>
        {pogled.ekran === 'pocetna' && <Pocetna stanje={stanje} onOtvori={() => setPogled({ ekran: 'ruta' })} />}
        {pogled.ekran === 'ruta' && <RutaEkran stanje={stanje} onOdaberi={otvoriLokalitet} />}
        {pogled.ekran === 'planer' && <Planer stanje={stanje} onOdaberi={otvoriIzPlanera} />}
        {pogled.ekran === 'lokalitet' && (
          <LokalitetEkran
            key={pogled.id}
            id={pogled.id}
            stanje={stanje}
            demo={demo}
            natragTekst={pogled.natrag === 'planer' ? 'Natrag na planer' : pogled.natrag === 'skupina' ? 'Natrag na skupinu' : pogled.natrag === 'profil' ? 'Natrag na profil' : 'Natrag na rutu'}
            onNatrag={() =>
              setPogled(
                pogled.natrag === 'skupina' && pogled.skupinaId
                  ? { ekran: 'skupina', id: pogled.skupinaId }
                  : { ekran: pogled.natrag === 'planer' ? 'planer' : pogled.natrag === 'profil' ? 'profil' : 'ruta' },
              )
            }
          />
        )}
        {pogled.ekran === 'pogodnosti' && <Pogodnosti onPrijava={() => setPrijava('prijava')} />}
        {pogled.ekran === 'profil' && (
          <Profil
            stanje={stanje}
            demo={demo}
            setDemo={setDemo}
            kartica={profilKartica}
            setKartica={setProfilKartica}
            onPrijava={(k) => setPrijava(k ?? 'prijava')}
            onOtvoriSkupinu={(id) => setPogled({ ekran: 'skupina', id })}
            onOtvoriKorisnika={(adresa) => setPogled({ ekran: 'korisnik', adresa, natrag: { ekran: 'profil' } })}
            onOtvoriLokalitet={(id) => setPogled({ ekran: 'lokalitet', id, natrag: 'profil' })}
          />
        )}
        {pogled.ekran === 'skupina' && (
          <SkupinaEkran
            key={pogled.id}
            id={pogled.id}
            onNatrag={() => {
              setProfilKartica('skupine')
              setPogled({ ekran: 'profil' })
            }}
            onOtvoriLokalitet={(lid) => setPogled({ ekran: 'lokalitet', id: lid, natrag: 'skupina', skupinaId: pogled.id })}
            onOtvoriKorisnika={(adresa) => setPogled({ ekran: 'korisnik', adresa, natrag: pogled })}
          />
        )}
        {pogled.ekran === 'korisnik' && (
          <ProfilKorisnika
            key={pogled.adresa}
            adresa={pogled.adresa}
            onNatrag={() => setPogled(pogled.natrag)}
            onOtvoriSkupinu={(id) => setPogled({ ekran: 'skupina', id })}
          />
        )}
      </main>

      <nav className="donja-navigacija">
        <button className={pogled.ekran === 'pocetna' ? 'aktivan' : ''} onClick={() => setPogled({ ekran: 'pocetna' })}>
          <IkKompas />Istraži
        </button>
        <button
          className={pogled.ekran === 'ruta' || (pogled.ekran === 'lokalitet' && pogled.natrag === 'ruta') ? 'aktivan' : ''}
          onClick={() => setPogled({ ekran: 'ruta' })}
        >
          <IkKarta />Ruta
        </button>
        <button
          className={pogled.ekran === 'planer' || (pogled.ekran === 'lokalitet' && pogled.natrag === 'planer') ? 'aktivan' : ''}
          onClick={() => setPogled({ ekran: 'planer' })}
        >
          <IkAuto />Planer
        </button>
        <button className={pogled.ekran === 'pogodnosti' ? 'aktivan' : ''} onClick={() => setPogled({ ekran: 'pogodnosti' })}>
          <IkPoklon />Pogodnosti
        </button>
        <button
          className={['profil', 'skupina', 'korisnik'].includes(pogled.ekran) || (pogled.ekran === 'lokalitet' && (pogled.natrag === 'skupina' || pogled.natrag === 'profil')) ? 'aktivan' : ''}
          onClick={() => setPogled({ ekran: 'profil' })}
        >
          <IkOsoba />Profil
        </button>
      </nav>
    </div>
  )
}
