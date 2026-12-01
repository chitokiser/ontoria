// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract Onut is ERC20 {
    uint256 public constant INITIAL_SUPPLY = 100_000_000;

    constructor() ERC20("Onetoria Utility Token", "ONUT") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }

    function decimals() public pure override returns (uint8) {
        return 0;
    }
}
