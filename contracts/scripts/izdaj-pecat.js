// Ručno izdavanje pečata (za test i demo).
// Pokretanje (PowerShell):  $env:TURIST="0x..."; $env:LOKALITET="4"; npx hardhat run scripts/izdaj-pecat.js --network amoy
// Pokretanje (CMD):         set TURIST=0x... && set LOKALITET=4 && npx hardhat run scripts/izdaj-pecat.js --network amoy
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

async function main() {
  const turist = process.env.TURIST?.trim();
  const lokalitet = Number(process.env.LOKALITET);
  if (!turist || !lokalitet) throw new Error("Postavite TURIST (adresa) i LOKALITET (1–10).");

  const adrese = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "deployments", `${network.name}.json`)));
  const pecat = await ethers.getContractAt("MSPPecat", adrese.MSPPecat);
  const bodovi = await ethers.getContractAt("MSPBodovi", adrese.MSPBodovi);

  const tx = await pecat.izdaj(turist, lokalitet);
  const rc = await tx.wait();
  await (await bodovi.dodijeli(turist, 10)).wait();
  console.log(`Pečat lokaliteta ${lokalitet} izdan za ${turist}. Transakcija: ${rc.hash}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
