// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Leaderboard} from "../src/Leaderboard.sol";

contract LeaderboardTest is Test {
    Leaderboard board;
    address alice = address(0xA11CE);
    address bob = address(0xB0B);

    function setUp() public {
        board = new Leaderboard();
    }

    function test_SubmitStoresBestScore() public {
        vm.prank(alice);
        board.submitScore(100);
        assertEq(board.bestScore(alice), 100);
        assertEq(board.playerCount(), 1);
    }

    function test_RevertWhenNotHigher() public {
        vm.startPrank(alice);
        board.submitScore(100);
        vm.expectRevert(abi.encodeWithSelector(Leaderboard.ScoreNotHigher.selector, 100, 100));
        board.submitScore(100);
        vm.stopPrank();
    }

    function test_TopPlayersSortedDescending() public {
        vm.prank(alice);
        board.submitScore(50);
        vm.prank(bob);
        board.submitScore(80);

        (address[] memory addresses, uint32[] memory scores) = board.topPlayers(10);
        assertEq(addresses.length, 2);
        assertEq(addresses[0], bob);
        assertEq(scores[0], 80);
        assertEq(addresses[1], alice);
        assertEq(scores[1], 50);
    }

    function test_TopPlayersRespectsLimit() public {
        vm.prank(alice);
        board.submitScore(50);
        vm.prank(bob);
        board.submitScore(80);

        (address[] memory addresses,) = board.topPlayers(1);
        assertEq(addresses.length, 1);
        assertEq(addresses[0], bob);
    }
}
