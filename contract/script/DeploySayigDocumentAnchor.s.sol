// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {SayigDocumentAnchor} from "../src/SayigDocumentAnchor.sol";

contract DeploySayigDocumentAnchor is Script {
    function run() external returns (SayigDocumentAnchor anchor) {
        vm.startBroadcast();
        anchor = new SayigDocumentAnchor();
        vm.stopBroadcast();
    }
}
