// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {SayigDocumentAnchor} from "../src/SayigDocumentAnchor.sol";

contract SayigDocumentAnchorTest is Test {
    SayigDocumentAnchor private anchor;

    function setUp() public {
        anchor = new SayigDocumentAnchor();
    }

    function testAnchorDocument() public {
        bytes32 envelopeHash = keccak256("envelope");
        bytes32 documentHash = keccak256("document");

        vm.expectEmit(true, true, true, false);
        emit SayigDocumentAnchor.DocumentAnchored(envelopeHash, documentHash, address(this), uint64(block.timestamp));
        anchor.anchorDocument(envelopeHash, documentHash);

        SayigDocumentAnchor.Anchor memory stored = anchor.getAnchor(envelopeHash);
        assertEq(stored.documentHash, documentHash);
        assertEq(stored.anchorer, address(this));
        assertEq(stored.anchoredAt, uint64(block.timestamp));
        assertTrue(anchor.isAnchored(envelopeHash));
    }

    function testCannotAnchorSameEnvelopeTwice() public {
        bytes32 envelopeHash = keccak256("envelope");
        bytes32 documentHash = keccak256("document");

        anchor.anchorDocument(envelopeHash, documentHash);

        vm.expectRevert(abi.encodeWithSelector(SayigDocumentAnchor.EnvelopeAlreadyAnchored.selector, envelopeHash));
        anchor.anchorDocument(envelopeHash, documentHash);
    }
}
