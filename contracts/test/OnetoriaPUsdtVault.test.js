const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("OnetoriaPUsdtVault (opBNB P <-> USDT + 3-of-5 Multi-Sig)", function () {
  let usdt, vault;
  let admin, signer, g1, g2, g3, g4, g5, user, treasury;

  async function signVoucher(orderId, recipient, pAmount, usdtAmount, nonce, deadline) {
    const net = await ethers.provider.getNetwork();
    const domain = {
      name: "OnetoriaPUsdtVault",
      version: "1",
      chainId: net.chainId,
      verifyingContract: await vault.getAddress()
    };
    const types = {
      WithdrawVoucher: [
        { name: "orderId", type: "bytes32" },
        { name: "recipient", type: "address" },
        { name: "pAmount", type: "uint256" },
        { name: "usdtAmount", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" }
      ]
    };
    return signer.signTypedData(domain, types, {
      orderId,
      recipient,
      pAmount,
      usdtAmount,
      nonce,
      deadline
    });
  }

  beforeEach(async () => {
    [admin, signer, g1, g2, g3, g4, g5, user, treasury] = await ethers.getSigners();
    const MockUSDT = await ethers.getContractFactory("MockUSDT");
    usdt = await MockUSDT.deploy();
    await usdt.waitForDeployment();

    const Vault = await ethers.getContractFactory("OnetoriaPUsdtVault");
    vault = await Vault.deploy(
      await usdt.getAddress(),
      admin.address,
      signer.address,
      [g1.address, g2.address, g3.address, g4.address, g5.address],
      ethers.parseEther("500"),   // userDailyLimitUsdt = 500 USDT
      ethers.parseEther("10000"), // globalDailyLimitUsdt = 10,000 USDT
      ethers.parseEther("1"),     // minWithdrawalUsdt = 1 USDT
      ethers.parseEther("500")    // maxWithdrawalUsdt = 500 USDT
    );
    await vault.waitForDeployment();

    // Fund vault with 50,000 USDT
    await usdt.transfer(await vault.getAddress(), ethers.parseEther("50000"));
  });

  it("allows user to claim USDT with valid EIP-712 voucher (user pays gas) and blocks replay", async () => {
    const orderId = ethers.id("order-001");
    const pAmount = 100000n;
    const usdtAmount = ethers.parseEther("10");
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const sig = await signVoucher(orderId, user.address, pAmount, usdtAmount, 0n, deadline);

    await expect(vault.connect(user).claimWithdrawal(orderId, pAmount, usdtAmount, deadline, sig))
      .to.emit(vault, "WithdrawalClaimed");

    expect(await usdt.balanceOf(user.address)).to.equal(usdtAmount);

    // Replay must fail
    await expect(
      vault.connect(user).claimWithdrawal(orderId, pAmount, usdtAmount, deadline, sig)
    ).to.be.revertedWithCustomError(vault, "OrderAlreadyUsed");
  });

  it("enforces admin-configurable user daily withdrawal limit", async () => {
    await vault.connect(admin).updateLimits(
      ethers.parseEther("100"),
      ethers.parseEther("5000"),
      ethers.parseEther("1"),
      ethers.parseEther("100"),
      0
    );

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const sig1 = await signVoucher(ethers.id("ord-a"), user.address, 800000n, ethers.parseEther("80"), 0n, deadline);
    await vault.connect(user).claimWithdrawal(ethers.id("ord-a"), 800000n, ethers.parseEther("80"), deadline, sig1);

    // Second withdrawal of 30 USDT exceeds 100 USDT daily cap
    const sig2 = await signVoucher(ethers.id("ord-b"), user.address, 300000n, ethers.parseEther("30"), 1n, deadline);
    await expect(
      vault.connect(user).claimWithdrawal(ethers.id("ord-b"), 300000n, ethers.parseEther("30"), deadline, sig2)
    ).to.be.revertedWithCustomError(vault, "UserDailyLimitExceeded");
  });

  it("requires strictly 3 of 5 guardians to withdraw contract USDT funds", async () => {
    const amount = ethers.parseEther("1000");

    // Guardian 1 creates proposal (1/5)
    await vault.connect(g1).createProposal(0, treasury.address, ethers.ZeroAddress, amount, "Treasury rebalance");

    // 1/5 cannot execute
    await expect(vault.connect(g1).executeProposal(1))
      .to.be.revertedWithCustomError(vault, "InsufficientApprovals");

    // Guardian 2 approves (2/5) — still cannot execute
    await vault.connect(g2).approveProposal(1);
    await expect(vault.connect(g2).executeProposal(1))
      .to.be.revertedWithCustomError(vault, "InsufficientApprovals");

    // Guardian 3 approves (3/5) — now execution succeeds!
    await vault.connect(g3).approveProposal(1);
    await expect(vault.connect(g3).executeProposal(1))
      .to.emit(vault, "ProposalExecuted");

    expect(await usdt.balanceOf(treasury.address)).to.equal(amount);
  });

  it("allows emergency pause by any guardian and blocks withdrawals while paused", async () => {
    await vault.connect(g4).pause();
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const sig = await signVoucher(ethers.id("ord-p"), user.address, 10000n, ethers.parseEther("1"), 0n, deadline);
    await expect(
      vault.connect(user).claimWithdrawal(ethers.id("ord-p"), 10000n, ethers.parseEther("1"), deadline, sig)
    ).to.be.reverted;
  });

  it("supports reverse USDT -> P deposit event", async () => {
    await usdt.mint(user.address, ethers.parseEther("25"));
    await usdt.connect(user).approve(await vault.getAddress(), ethers.parseEther("25"));
    const uidHash = ethers.id("user-uuid-123");

    await expect(vault.connect(user).depositUsdtForP(ethers.parseEther("25"), uidHash))
      .to.emit(vault, "UsdtDepositedForP")
      .withArgs(user.address, uidHash, ethers.parseEther("25"));
  });
});
