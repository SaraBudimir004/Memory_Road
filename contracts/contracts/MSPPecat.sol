// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title Memory Road – pečat lokaliteta
/// @notice Soulbound (neprenosivi) NFT koji dokazuje posjet lokalitetu kulturne baštine.
///         Svaki turist može imati najviše jedan pečat po lokalitetu.
///         Implementira ERC-5192 (Minimal Soulbound NFT): locked() je uvijek true.
contract MSPPecat is ERC721, AccessControl {
    using Strings for uint256;

    /// @notice Uloga koja smije izdavati pečate (backend nakon provjere GPS-a i slike).
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    struct Posjet {
        uint16 lokalitetId;
        uint64 vrijeme;
    }

    uint256 public ukupnoIzdano;
    string private _baseTokenURI;

    mapping(uint256 tokenId => Posjet) public posjet;
    mapping(address turist => mapping(uint16 lokalitetId => uint256 tokenId)) public pecatTurista;
    mapping(address turist => uint256) public brojPecata;

    /// @dev ERC-5192
    event Locked(uint256 tokenId);
    event PecatIzdan(address indexed turist, uint16 indexed lokalitetId, uint256 tokenId, uint64 vrijeme);

    error PecatVecPostoji(address turist, uint16 lokalitetId);
    error PecatJeNeprenosiv();
    error NepostojeciPecat(uint256 tokenId);

    constructor(address admin, string memory baseURI) ERC721("Memory Road Pecat", "MRP") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
        _baseTokenURI = baseURI;
    }

    /// @notice Izdaje pečat turistu za posjet lokalitetu.
    function izdaj(address turist, uint16 lokalitetId) external onlyRole(MINTER_ROLE) returns (uint256 tokenId) {
        if (pecatTurista[turist][lokalitetId] != 0) revert PecatVecPostoji(turist, lokalitetId);

        tokenId = ++ukupnoIzdano;
        uint64 sada = uint64(block.timestamp);
        posjet[tokenId] = Posjet(lokalitetId, sada);
        pecatTurista[turist][lokalitetId] = tokenId;
        brojPecata[turist] += 1;

        _safeMint(turist, tokenId);
        emit Locked(tokenId);
        emit PecatIzdan(turist, lokalitetId, tokenId, sada);
    }

    /// @notice Ima li turist pečat lokaliteta (koristi se i za provjeru recenzija).
    function imaPecat(address turist, uint16 lokalitetId) external view returns (bool) {
        return pecatTurista[turist][lokalitetId] != 0;
    }

    /// @notice ERC-5192: svi pečati su zaključani (soulbound).
    function locked(uint256 tokenId) external view returns (bool) {
        if (_ownerOf(tokenId) == address(0)) revert NepostojeciPecat(tokenId);
        return true;
    }

    function postaviBaseURI(string calldata baseURI) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _baseTokenURI = baseURI;
    }

    /// @notice Metapodaci po lokalitetu: <baseURI><lokalitetId>.json
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return string.concat(_baseTokenURI, uint256(posjet[tokenId].lokalitetId).toString(), ".json");
    }

    /// @dev Soulbound: dopušten je samo mint (from == 0). Svaki prijenos se odbija.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0)) revert PecatJeNeprenosiv();
        return super._update(to, tokenId, auth);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, AccessControl) returns (bool) {
        // 0xb45a3c0e = ERC-5192
        return interfaceId == 0xb45a3c0e || super.supportsInterface(interfaceId);
    }
}
