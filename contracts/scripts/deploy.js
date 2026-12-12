// Deploy oba ugovora i spremi adrese u deployments/<mreža>.json
// Pokretanje: npx hardhat run scripts/deploy.js --network amoy
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

async function main() {
  const [admin] = await ethers.getSigners();
  console.log(`Mreža: ${network.name}, admin: ${admin.address}`);

  const baseURI = process.env.PECAT_BASE_URI || "https://memory-set-point.example/pecati/";
  const pecat = await ethers.deployContract("MSPPecat", [admin.address, baseURI]);
  await pecat.waitForDeployment();
  const bodovi = await ethers.deployContract("MSPBodovi", [admin.address]);
  await bodovi.waitForDeployment();

  // Registracija partnera (obrtnika i ugostitelja) iz zajedničkog popisa aplikacije
  const partneriPut = path.join(__dirname, "..", "..", "src", "data", "partneri.json");
  if (fs.existsSync(partneriPut)) {
    for (const p of JSON.parse(fs.readFileSync(partneriPut, "utf8"))) {
      await (await bodovi.dodajPartnera(p.adresa, p.naziv)).wait();
      console.log(`Partner dodan: ${p.naziv}`);
    }
  }

  const adrese = {
    mreza: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    MSPPecat: await pecat.getAddress(),
    MSPBodovi: await bodovi.getAddress(),
    admin: admin.address,
    vrijeme: new Date().toISOString(),
  };

  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(adrese, null, 2));
  console.log(adrese);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
