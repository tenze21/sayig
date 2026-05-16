// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SayigDocumentAnchor
/// @notice Append-only registry for Sayig verification envelope hashes.
contract SayigDocumentAnchor {
    struct Anchor {
        bytes32 documentHash;
        address anchorer;
        uint64 anchoredAt;
    }

    mapping(bytes32 envelopeHash => Anchor anchor) private anchors;

    event DocumentAnchored(
        bytes32 indexed envelopeHash,
        bytes32 indexed documentHash,
        address indexed anchorer,
        uint64 anchoredAt
    );

    error EnvelopeHashRequired();
    error DocumentHashRequired();
    error EnvelopeAlreadyAnchored(bytes32 envelopeHash);

    function anchorDocument(bytes32 envelopeHash, bytes32 documentHash) external {
        if (envelopeHash == bytes32(0)) revert EnvelopeHashRequired();
        if (documentHash == bytes32(0)) revert DocumentHashRequired();
        if (anchors[envelopeHash].anchoredAt != 0) revert EnvelopeAlreadyAnchored(envelopeHash);

        uint64 anchoredAt = uint64(block.timestamp);
        anchors[envelopeHash] = Anchor({
            documentHash: documentHash,
            anchorer: msg.sender,
            anchoredAt: anchoredAt
        });

        emit DocumentAnchored(envelopeHash, documentHash, msg.sender, anchoredAt);
    }

    function isAnchored(bytes32 envelopeHash) external view returns (bool) {
        return anchors[envelopeHash].anchoredAt != 0;
    }

    function getAnchor(bytes32 envelopeHash) external view returns (Anchor memory) {
        return anchors[envelopeHash];
    }
}
