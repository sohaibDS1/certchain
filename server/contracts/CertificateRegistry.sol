// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CertificateRegistry {
    address public immutable owner;
    struct Cert { uint64 issuedAt; bool revoked; }
    mapping(bytes32 => Cert) public certs;
    event Issued(bytes32 indexed hash);
    event Revoked(bytes32 indexed hash);

    constructor() { owner = msg.sender; }
    modifier onlyOwner() { require(msg.sender == owner, "Not owner"); _; }

    function issue(bytes32 hash) external onlyOwner {
        require(certs[hash].issuedAt == 0, "Already issued");
        certs[hash] = Cert(uint64(block.timestamp), false);
        emit Issued(hash);
    }

    function revoke(bytes32 hash) external onlyOwner {
        require(certs[hash].issuedAt != 0 && !certs[hash].revoked, "Cannot revoke");
        certs[hash].revoked = true;
        emit Revoked(hash);
    }
}
