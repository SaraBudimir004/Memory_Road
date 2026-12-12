# Što treba instalirati prije pokretanja

## Obavezno

| Program | Verzija | Preuzimanje | Provjera u terminalu |
|---|---|---|---|
| **Node.js** (uključuje npm) | 20 ili novija (preporuka: LTS) | https://nodejs.org | `node -v` |
| **npm** | 10 ili novija (dolazi uz Node.js) | — | `npm -v` |
| **Git** | bilo koja novija | https://git-scm.com | `git --version` |
| **Preglednik** | Chrome, Edge, Firefox ili Safari (novije verzije) | — | — |

Projekt je provjeren s Node.js 22.17 i npm 10.9.

> **Windows:** nakon instalacije Node.js zatvori i ponovno otvori terminal (ili VS Code), da naredbe `node` i `npm` postanu dostupne.

## Paketi projekta

Sve biblioteke (React, Vite, Leaflet, MapLibre, ethers, Hardhat, OpenZeppelin…) navedene su u datotekama `package.json` i instaliraju se automatski. Ništa ne treba instalirati ručno. Projekt ima tri dijela i svaki ima svoje pakete:

```bash
npm install                     # aplikacija (korijenska mapa)
npm install --prefix contracts  # pametni ugovori i lokalni blockchain
npm install --prefix backend    # backend
```

Prvo kompajliranje ugovora automatski preuzima Solidity kompajler, pa tada treba internetska veza.

## Nije potrebno

- **MetaMask ni drugi kripto novčanik:** aplikacija sama stvara novčanik u pregledniku.
- **Kriptovalute:** lokalni blockchain koristi testne račune, a gas plaća backend.
- **Baza podataka:** za prototip se podaci spremaju u `backend/data/baza.json`, koji se stvara sam.

## Opcionalno

| Što | Čemu služi |
|---|---|
| Anthropic API ključ (`LLM_API_KEY` u `backend/.env`) | Audio vodič priče piše AI model. Bez ključa vodič čita tekst iz baze. |
| Testni novčanik + besplatni testni POL (faucet) | Deploy na testnet Polygon Amoy umjesto lokalnog blockchaina. Upute su u [contracts/README.md](contracts/README.md). |
| Mobitel na istoj Wi-Fi mreži | Isprobavanje kamere, GPS-a i skeniranja QR kodova |

## Mrežni portovi

Ovi portovi moraju biti slobodni:

| Port | Što |
|---|---|
| 5173 | aplikacija (Vite) |
| 3001 | backend |
| 8545 | lokalni blockchain (Hardhat) |
