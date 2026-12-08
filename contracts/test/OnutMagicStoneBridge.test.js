const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("OnutMagicStoneBridge (1:1 ONUT <-> Magic Stone)", function () {
  async function deployFixture() {
    const [admin, signer, user] = await ethers.getSigners();
    const MockUSDT = await ethers.getContractFactory("MockUSDT");
    const onut = await MockUSDT.deploy();
    await onut.waitForDeployment();

    const Bridge = await ethers.getContractFactory("OnutMagicStoneBridge");
    const bridge = await Bridge.deploy(
      await onut.getAddress(),
      admin.address,
      signer.address,
      100000n,
      1000000n
    );
    await bridge.waitForDeployment();

    await onut.mint(user.address, 50000n);
    return { admin, signer, user, onut, bridge };
  }

  it("allows 1:1 ONUT -> Magic Stone purchase and 1:1 Magic Stone -> ONUT voucher claim", async function () {
    const { signer, user, onut, bridge } = await deployFixture();
    const bridgeAddr = await bridge.getAddress();
    const userIdHash = ethers.id("user-uuid-123");

    // 1) Buy 1,000 Magic Stones with 1,000 ONUT
    await onut.connect(user).approve(bridgeAddr, 1000n);
    await expect(bridge.connect(user).buyMagicStone(1000n, userIdHash))
      .to.emit(bridge, "MagicStonePurchased")
      .withArgs(user.address, userIdHash, 1000n, 1000n);

    expect(await bridge.vaultOnutBalance()).to.equal(1000n);

    // 2) Claim 400 ONUT back using EIP-712 voucher
    const orderId = ethers.id("order-uuid-456");
    const nonce = await bridge.nonces(user.address);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
    const { chainId } = await ethers.provider.getNetwork();

    const sig = await signer.signTypedData(
      { name: "OnutMagicStoneBridge", version: "1", chainId, verifyingContract: bridgeAddr },
      {
        ClaimOnutVoucher: [
          { name: "orderId", type: "bytes32" },
          { name: "recipient", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" }
        ]
      },
      { orderId, recipient: user.address, amount: 400n, nonce, deadline }
    );

    await expect(bridge.connect(user).claimOnutFromMagicStone(orderId, 400n, deadline, sig))
      .to.emit(bridge, "OnutClaimedFromMagicStone")
      .withArgs(orderId, user.address, 400n, 0n);

    expect(await onut.balanceOf(user.address)).to.equal(49400n);
    expect(await bridge.vaultOnutBalance()).to.equal(600n);

    // Replay must revert
    await expect(
      bridge.connect(user).claimOnutFromMagicStone(orderId, 400n, deadline, sig)
    ).to.be.revertedWithCustomError(bridge, "OrderAlreadyUsed");
  });
});
