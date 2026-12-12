# Memory Road · digitalna putovnica Hercegovine

Aplikacija za turiste koji obilaze kulturnu baštinu Hercegovine. Na svakom lokalitetu dobiješ digitalni pečat, skupljaš bodove i trošiš ih kod lokalnih ugostitelja i obrtnika.

Nastalo na hakatonu **Hackathon by SUMIT 2026** (tema: Turizam i kulturna baština).

## Prezentacija i demo

- [Demo video: Mostar pješice](https://github.com/SaraBudimir004/Memory_Road/releases/download/v1.0/Mostar-pjesice.mp4) (MP4, 115 MB)
- [Prezentacija](https://github.com/SaraBudimir004/Memory_Road/releases/download/v1.0/Memory_Road_prezentacija.pptx) (PowerPoint, 122 MB)

Obje datoteke nalaze se i u [Releaseu v1.0](https://github.com/SaraBudimir004/Memory_Road/releases/tag/v1.0).

## Što aplikacija radi
**Odabereš rutu.** „Mostar pješice” ili „Hercegovina autom”: 10 lokaliteta (Stari most, Kujundžiluk, Blagaj, Počitelj, Kravice, Radimlja…) na karti, poredanih redom obilaska. Cilj je obići 5.

**Dođeš na lokalitet i fotografiraš ga.** Aplikacija provjeri jesi li stvarno tamo (GPS) i dodijeli ti **pečat** u digitalnoj putovnici.

**Otključaš priču mjesta.** Kratka povijest, savjet za posjet, klizač **„nekad i sad”** sa starom i današnjom fotografijom i objave drugih posjetitelja.

**Bodove trošiš kod partnera.** Za svaki pečat dobiješ bodove. Kod ugostitelja ili obrtnika pokažeš QR kod, oni ga skeniraju i dobiješ popust.

**Audio vodič.** Dok voziš ili šetaš, aplikacija prepozna da se približavaš lokalitetu i naglas ispriča njegovu priču.

**3D tura.** Noćna 3D karta sa svijetlećom rutom kroz koju kamera „preleti” lokalitet po lokalitet.

**Planer.** Upišeš koliko vremena imaš (od 1 sata do 2 dana) i što te zanima (povijest, priroda, arhitektura…), a aplikacija složi rutu od tvoje lokacije.

**Društveno.** Prijatelji, zajedničke skupine s izazovima (+20 bodova kad ih riješite) i trgovina za uređivanje profila.

### Zašto blockchain?

- **Pečati su tvoji:** trajni su, ne mogu se prodati ni krivotvoriti i ne ovise o aplikaciji.
- **Nema lažnih recenzija:** objavu o lokalitetu može napisati samo netko tko ima njegov pečat.
- **Jedan program vjernosti za sve partnere**, bez zajedničke baze koju netko mora voditi.
- **Korisnik ništa od toga ne vidi:** nema kripto novčanika ni seed fraze i ništa se ne plaća.

**Tehnologije:** React + TypeScript + Vite · Leaflet i MapLibre (karte) · Node.js backend · Solidity pametni ugovori (Hardhat, OpenZeppelin)

## Pokretanje

Potreban je **Node.js 20+** ([nodejs.org](https://nodejs.org)). Više detalja ima u [REQUIREMENTS.md](REQUIREMENTS.md).

**1. Instalacija** (samo prvi put)

```bash
npm install
npm install --prefix contracts
npm install --prefix backend
```

**2. Pokreni tri terminala** (svi ostaju otvoreni)

| Terminal | Naredbe |
|---|---|
| 1 · blockchain | `cd contracts` pa `npm run node` |
| 2 · backend | `cd contracts` pa `npm run deploy:local`, zatim `cd ../backend` pa `npm start` |
| 3 · aplikacija | `npm run dev` |

**3. Otvori** http://localhost:5173



