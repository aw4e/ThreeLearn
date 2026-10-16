// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {Leaderboard} from "../src/Leaderboard.sol";

contract Deploy is Script {
    function run() external returns (Leaderboard board) {
        vm.startBroadcast();
        board = new Leaderboard();
        vm.stopBroadcast();
        console.log("Leaderboard deployed at", address(board));
    }
}
