# Memory Road · pametni ugovori

| Ugovor | Što radi |
|---|---|
| `MSPPecat` | Soulbound NFT pečat (ERC-721 + ERC-5192). Jedan pečat po turistu i lokalitetu, ne može se prenijeti ni prodati. Izdaje ga samo backend (`MINTER_ROLE`) nakon provjere GPS-a i slike. `imaPecat(turist, lokalitet)` služi i za provjeru recenzija. |
| `MSPBodovi` | Bodovi vjernosti (ERC-20, bez decimala). Backend dodjeljuje bodove uz pečat, a turist ih iskorištava kod partnera (`PARTNER_ROLE`), uz događaj `BodoviIskoristeni`. |

## Pokretanje

```
cd contracts
npm install
npm test
```

## Lokalni blockchain (za demo bez interneta)

U jednom terminalu:
```
npm run node
```
U drugom:
```
npm run deploy:local
```

## Deploy na testnet (Polygon Amoy)

1. Napravite NOVI testni novčanik (npr. MetaMask) i nikad ne koristite onaj s pravim novcem.
2. Kopirajte `.env.example` u `.env` i upišite `PRIVATE_KEY` tog novčanika.
3. Uzmite besplatne testne POL tokene s faucet stranice za Amoy.
4. Pokrenite:
```
npm run deploy:amoy
```
Adrese ugovora spremaju se u `deployments/amoy.json`.

Ručno izdavanje pečata (CMD):
```
set TURIST=0xADRESA_TURISTA&& set LOKALITET=4&& npx hardhat run scripts/izdaj-pecat.js --network amoy
```
Transakciju možete pokazati žiriju na block exploreru (Amoy Polygonscan).

## Napomene

- Turist bodove troši preko `iskoristiPotpisom`: potpiše bon (EIP-712), a backend ga šalje na blockchain i plaća gas. Funkciju `iskoristi` može pozvati i sam turist, ali tada gas plaća on.
- Na blockchain idu samo adrese, ID lokaliteta i vrijeme. Slike, imena i objave ostaju izvan lanca.
