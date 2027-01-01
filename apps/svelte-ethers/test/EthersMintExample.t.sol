// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {EthersMintExample} from "../src/contracts/EthersMintExample.sol";

interface Vm {
    function prank(address sender) external;
    function snapshotState() external returns (uint256);
    function revertToStateAndDelete(uint256 snapshotId) external returns (bool);
}

contract EthersMintExampleTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant ALICE = address(0xA11CE);
    address private constant BOB = address(0xB0B);
    EthersMintExample private token;

    function setUp() public {
        token = new EthersMintExample();
    }

    // All 8^4 traces of two callers choosing mint(), mint(0), mint(1) or mint(2).
    // Four calls can only allocate IDs 0..3. The model stores owners, never a cursor.
    function testAllFourCallMintTraces() public {
        address[4] memory owners;
        checkState(owners);
        explore(owners, 4);
    }

    function explore(address[4] memory owners, uint256 remaining) private {
        for (uint256 action; action < 8; ++action) {
            uint256 snapshot = vm.snapshotState();
            address sender = action < 4 ? ALICE : BOB;
            uint256 id = action % 4;
            bool automatic = id == 3;
            if (automatic) {
                id = 0;
                while (owners[id] != address(0)) ++id;
            }

            address previous = owners[id];
            vm.prank(sender);
            if (automatic) {
                token.mint();
            } else if (previous == address(0)) {
                token.mint(id);
            } else {
                try token.mint(id) {
                    revert("duplicate mint succeeded");
                } catch Error(string memory reason) {
                    require(keccak256(bytes(reason)) == keccak256("Token ID is taken"), "wrong revert");
                }
            }
            owners[id] = previous == address(0) ? sender : previous;
            checkState(owners);
            if (remaining > 1) explore(owners, remaining - 1);
            owners[id] = previous;
            require(vm.revertToStateAndDelete(snapshot), "snapshot restore failed");
        }
    }

    function checkState(address[4] memory owners) private view {
        uint256 aliceBalance;
        uint256 bobBalance;
        for (uint256 id; id < owners.length; ++id) {
            if (owners[id] == address(0)) {
                try token.ownerOf(id) {
                    revert("unminted token has an owner");
                } catch (bytes memory reason) {
                    bytes memory expected = abi.encodeWithSignature("ERC721NonexistentToken(uint256)", id);
                    require(keccak256(reason) == keccak256(expected), "wrong missing token error");
                }
            } else {
                require(token.ownerOf(id) == owners[id], "wrong owner");
                if (owners[id] == ALICE) ++aliceBalance;
                else ++bobBalance;
            }
        }
        require(token.totalSupply() == aliceBalance + bobBalance, "wrong supply");
        require(token.balanceOf(ALICE) == aliceBalance, "wrong Alice balance");
        require(token.balanceOf(BOB) == bobBalance, "wrong Bob balance");
    }

    function testTransferAndMaxIdLeaveTheLowestGapAvailable() public {
        uint256 max = type(uint256).max;
        vm.prank(ALICE);
        token.mint(max);
        vm.prank(BOB);
        token.mint(1);
        vm.prank(ALICE);
        token.mint();
        vm.prank(ALICE);
        token.transferFrom(ALICE, BOB, 0);
        vm.prank(ALICE);
        token.mint();

        require(token.ownerOf(max) == ALICE, "max ID lost");
        require(token.ownerOf(0) == BOB, "transfer lost");
        require(token.ownerOf(1) == BOB, "explicit ID lost");
        require(token.ownerOf(2) == ALICE, "wrong automatic ID");
        require(token.totalSupply() == 4, "transfer changed supply");
        require(token.balanceOf(ALICE) == 2 && token.balanceOf(BOB) == 2, "wrong balances");
    }
}
