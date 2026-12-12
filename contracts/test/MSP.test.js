const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Memory Road", function () {
  async function postavi() {
    const [admin, turist, drugi, partner] = await ethers.getSigners();
    const pecat = await ethers.deployContract("MSPPecat", [admin.address, "https://example.com/pecati/"]);
    const bodovi = await ethers.deployContract("MSPBodovi", [admin.address]);
    return { admin, turist, drugi, partner, pecat, bodovi };
  }

  describe("MSPPecat (soulbound pečat)", function () {
    it("izdaje pečat i bilježi lokalitet", async function () {
      const { pecat, turist } = await postavi();
      await expect(pecat.izdaj(turist.address, 4)).to.emit(pecat, "PecatIzdan");
      expect(await pecat.ownerOf(1)).to.equal(turist.address);
      expect(await pecat.imaPecat(turist.address, 4)).to.equal(true);
      expect(await pecat.imaPecat(turist.address, 5)).to.equal(false);
      expect((await pecat.posjet(1)).lokalitetId).to.equal(4);
      expect(await pecat.brojPecata(turist.address)).to.equal(1);
      expect(await pecat.tokenURI(1)).to.equal("https://example.com/pecati/4.json");
    });

    it("ne dopušta dva pečata za isti lokalitet", async function () {
      const { pecat, turist } = await postavi();
      await pecat.izdaj(turist.address, 4);
      await expect(pecat.izdaj(turist.address, 4)).to.be.revertedWithCustomError(pecat, "PecatVecPostoji");
    });

    it("pečat se ne može prenijeti (soulbound)", async function () {
      const { pecat, turist, drugi } = await postavi();
      await pecat.izdaj(turist.address, 4);
      await expect(
        pecat.connect(turist).transferFrom(turist.address, drugi.address, 1),
      ).to.be.revertedWithCustomError(pecat, "PecatJeNeprenosiv");
      expect(await pecat.locked(1)).to.equal(true);
      expect(await pecat.supportsInterface("0xb45a3c0e")).to.equal(true);
    });

    it("samo MINTER smije izdavati pečate", async function () {
      const { pecat, turist } = await postavi();
      await expect(pecat.connect(turist).izdaj(turist.address, 1)).to.be.revertedWithCustomError(
        pecat,
        "AccessControlUnauthorizedAccount",
      );
    });
  });

  describe("MSPBodovi (program vjernosti)", function () {
    it("turist iskorištava bodove kod partnera", async function () {
      const { bodovi, turist, partner } = await postavi();
      await bodovi.dodajPartnera(partner.address, "Kujundžija Kemo (primjer)");
      await bodovi.dodijeli(turist.address, 50);
      await expect(bodovi.connect(turist).iskoristi(partner.address, 30, "10% popusta"))
        .to.emit(bodovi, "BodoviIskoristeni")
        .withArgs(turist.address, partner.address, 30, "10% popusta");
      expect(await bodovi.balanceOf(turist.address)).to.equal(20);
    });

    it("gasless: relayer šalje bon koji je turist potpisao (EIP-712)", async function () {
      const { bodovi, admin, turist, partner } = await postavi();
      await bodovi.dodajPartnera(partner.address, "Konoba (primjer)");
      await bodovi.dodijeli(turist.address, 50);
      const rok = Math.floor(Date.now() / 1000) + 3600;
      const domena = {
        name: "Memory Road Bodovi",
        version: "1",
        chainId: (await ethers.provider.getNetwork()).chainId,
        verifyingContract: await bodovi.getAddress(),
      };
      const tipovi = {
        Bon: [
          { name: "turist", type: "address" },
          { name: "partner", type: "address" },
          { name: "iznos", type: "uint256" },
          { name: "pogodnost", type: "string" },
          { name: "nonce", type: "uint256" },
          { name: "rok", type: "uint256" },
        ],
      };
      const bon = { turist: turist.address, partner: partner.address, iznos: 20, pogodnost: "Kava gratis", nonce: 0, rok };
      const potpis = await turist.signTypedData(domena, tipovi, bon);

      // Šalje admin (relayer), a ne turist: turist ne plaća gas
      await expect(
        bodovi.connect(admin).iskoristiPotpisom(turist.address, partner.address, 20, "Kava gratis", rok, potpis),
      ).to.emit(bodovi, "BodoviIskoristeni");
      expect(await bodovi.balanceOf(turist.address)).to.equal(30);

      // Isti bon ne može se iskoristiti dvaput (nonce je potrošen)
      await expect(
        bodovi.iskoristiPotpisom(turist.address, partner.address, 20, "Kava gratis", rok, potpis),
      ).to.be.revertedWithCustomError(bodovi, "NeispravanPotpis");

      // Izmijenjen iznos = neispravan potpis
      const potpis2 = await turist.signTypedData(domena, tipovi, { ...bon, nonce: 1 });
      await expect(
        bodovi.iskoristiPotpisom(turist.address, partner.address, 25, "Kava gratis", rok, potpis2),
      ).to.be.revertedWithCustomError(bodovi, "NeispravanPotpis");
    });

    it("ne može se iskoristiti kod nekoga tko nije partner", async function () {
      const { bodovi, turist, drugi } = await postavi();
      await bodovi.dodijeli(turist.address, 50);
      await expect(bodovi.connect(turist).iskoristi(drugi.address, 10, "x")).to.be.revertedWithCustomError(
        bodovi,
        "AccessControlUnauthorizedAccount",
      );
    });
  });
});
