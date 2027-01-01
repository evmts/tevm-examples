#!/bin/sh
# Standalone, offline Foundry check. Requires forge and native solc >=0.8.24.
set -eu
cd "$(dirname "$0")/.."
oz=${OPENZEPPELIN_CONTRACTS:-node_modules/@openzeppelin/contracts}
oz=$(cd "$oz" && pwd -P)
solc=$(command -v solc)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/src/contracts" "$work/test"
cp test/EthersMintExample.t.sol "$work/test/"

# OpenZeppelin 5.6.1 requires ^0.8.24. Relax only the example's exact
# compiler pin in the temporary input, leaving the contract body unchanged.
sed 's/^pragma solidity 0\.8\.20;$/pragma solidity ^0.8.20;/' \
	src/contracts/EthersMintExample.sol > "$work/src/contracts/EthersMintExample.sol"

cd "$work"
forge test --root "$work" --offline --use "$solc" --no-cache -j 1 \
	-R "@openzeppelin/contracts/=$oz/"
