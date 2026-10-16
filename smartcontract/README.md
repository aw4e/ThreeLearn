# Smart contracts

Foundry project for the on-chain leaderboard on Monad Testnet (chain id 10143).

## Contract

`src/Leaderboard.sol` keeps the best score per wallet.

- `submitScore(uint32)` stores a score only when it beats the caller's current best.
- `bestScore(address)`, `playerCount()` and `topPlayers(limit)` read the board.

Scores come from the browser with no server check, so this is a testnet leaderboard and the
numbers can be forged. Do not attach real value to it without verified scores.

## Setup

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
cd smartcontract
forge install foundry-rs/forge-std --no-git
cp .env.example .env
```

## Test and deploy

```bash
forge test
source .env
forge script script/Deploy.s.sol --rpc-url monad_testnet --private-key $PRIVATE_KEY --broadcast
```

Get testnet MON from the Monad faucet first. Copy the printed address into the game's `.env`:

```
VITE_LEADERBOARD_ADDRESS=0x...
```
