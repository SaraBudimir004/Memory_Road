// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Nonces} from "@openzeppelin/contracts/utils/Nonces.sol";

/// @title Memory Road – bodovi vjernosti
/// @notice Zajednički program vjernosti za više lokalnih obrtnika i ugostitelja.
///         Turist dobiva bodove uz pečate; partner ih "spaljuje" u zamjenu za popust.
///         Nijedan partner ne vodi bazu: svi vide iste, nepromjenjive zapise.
/// @dev Bez naknada za turista: turist samo POTPIŠE bon (EIP-712), a bilo tko (backend/relayer)
///      ga pošalje na blockchain i plati gas. Potpis se ne može krivotvoriti ni iskoristiti dvaput (nonce).
contract MSPBodovi is ERC20, AccessControl, EIP712, Nonces {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant PARTNER_ROLE = keccak256("PARTNER_ROLE");

    bytes32 public constant BON_TYPEHASH =
        keccak256("Bon(address turist,address partner,uint256 iznos,string pogodnost,uint256 nonce,uint256 rok)");

    mapping(address partner => string) public nazivPartnera;

    event PartnerDodan(address indexed partner, string naziv);
    event BodoviIskoristeni(address indexed turist, address indexed partner, uint256 iznos, string pogodnost);

    error BonIstekao(uint256 rok);
    error NeispravanPotpis();

    constructor(address admin) ERC20("Memory Road Bodovi", "MRB") EIP712("Memory Road Bodovi", "1") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
    }

    /// @notice Bodovi su cijeli brojevi (10 bodova = 10), bez decimala.
    function decimals() public pure override returns (uint8) {
        return 0;
    }

    function dodijeli(address turist, uint256 iznos) external onlyRole(MINTER_ROLE) {
        _mint(turist, iznos);
    }

    function dodajPartnera(address partner, string calldata naziv) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(PARTNER_ROLE, partner);
        nazivPartnera[partner] = naziv;
        emit PartnerDodan(partner, naziv);
    }

    /// @notice Turist sam iskorištava bodove kod partnera (plaća gas sam).
    function iskoristi(address partner, uint256 iznos, string calldata pogodnost) external {
        _iskoristi(msg.sender, partner, iznos, pogodnost);
    }

    /// @notice Iskorištavanje potpisanim bonom (gasless za turista). Šalje ga relayer.
    function iskoristiPotpisom(
        address turist,
        address partner,
        uint256 iznos,
        string calldata pogodnost,
        uint256 rok,
        bytes calldata potpis
    ) external {
        if (block.timestamp > rok) revert BonIstekao(rok);
        bytes32 structHash = keccak256(
            abi.encode(BON_TYPEHASH, turist, partner, iznos, keccak256(bytes(pogodnost)), _useNonce(turist), rok)
        );
        if (ECDSA.recover(_hashTypedDataV4(structHash), potpis) != turist) revert NeispravanPotpis();
        _iskoristi(turist, partner, iznos, pogodnost);
    }

    function _iskoristi(address turist, address partner, uint256 iznos, string calldata pogodnost) internal {
        _checkRole(PARTNER_ROLE, partner);
        _burn(turist, iznos);
        emit BodoviIskoristeni(turist, partner, iznos, pogodnost);
    }
}
