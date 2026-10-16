// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract Leaderboard {
    uint256 public constant MAX_PAGE = 100;

    mapping(address => uint32) public bestScore;
    address[] private players;

    event ScoreSubmitted(address indexed player, uint32 score);

    error ScoreNotHigher(uint32 current, uint32 submitted);

    function submitScore(uint32 score) external {
        uint32 current = bestScore[msg.sender];
        if (score <= current) {
            revert ScoreNotHigher(current, score);
        }
        if (current == 0) {
            players.push(msg.sender);
        }
        bestScore[msg.sender] = score;
        emit ScoreSubmitted(msg.sender, score);
    }

    function playerCount() external view returns (uint256) {
        return players.length;
    }

    function topPlayers(uint256 limit)
        external
        view
        returns (address[] memory addresses, uint32[] memory scores)
    {
        uint256 total = players.length;
        uint256 size = limit < total ? limit : total;
        if (size > MAX_PAGE) {
            size = MAX_PAGE;
        }

        addresses = new address[](size);
        scores = new uint32[](size);

        for (uint256 i = 0; i < total; i++) {
            address player = players[i];
            uint32 score = bestScore[player];

            uint256 slot = size;
            while (slot > 0 && scores[slot - 1] < score) {
                slot--;
            }
            if (slot == size) {
                continue;
            }
            for (uint256 j = size - 1; j > slot; j--) {
                addresses[j] = addresses[j - 1];
                scores[j] = scores[j - 1];
            }
            addresses[slot] = player;
            scores[slot] = score;
        }
    }
}
