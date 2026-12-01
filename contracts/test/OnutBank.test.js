const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Onut and OnutBank", function () {
  let deployer;
  let alice;
  let bob;
  let onut;
  let usdt;
  let bank;

  beforeEach(async function () {
    [deployer, alice, bob] = await ethers.getSigners();

    const Onut = await ethers.getContractFactory("Onut");
    onut = await Onut.deploy();
    await onut.waitForDeployment();

    const MockUSDT = await ethers.getContractFactory("MockUSDT");
    usdt = await MockUSDT.deploy();
    await usdt.waitForDeployment();

    const OnutBank = await ethers.getContractFactory("OnutBank");
    bank = await OnutBank.deploy(
      await onut.getAddress(),
      await usdt.getAddress(),
      7 * 24 * 60 * 60,
      true,
      true,
      true
    );
    await bank.waitForDeployment();

    await onut.transfer(alice.address, 1_000);
    await onut.transfer(bob.address, 1_000);
    await usdt.mint(alice.address, ethers.parseEther("1000"));
    await usdt.mint(bob.address, ethers.parseEther("1000"));
  });

  it("mints the full fixed supply to the deployer", async function () {
    expect(await onut.decimals()).to.equal(0);
    expect(await onut.totalSupply()).to.equal(100_000_000n);
    expect(await onut.balanceOf(deployer.address)).to.equal(99_998_000n);
  });

  it("keeps buy, sell, and dividend-distribution switches independent", async function () {
    await onut.approve(await bank.getAddress(), 1_000);
    await bank.fundOnutInventory(1_000);
    await usdt.connect(alice).approve(await bank.getAddress(), ethers.parseEther("10"));

    await bank.connect(alice).buy(100, ethers.parseEther("1"));
    await bank.setBuyEnabled(false);
    await expect(bank.connect(alice).buy(1, 0)).to.be.revertedWith("BUY_PAUSED");

    await onut.connect(alice).approve(await bank.getAddress(), 100);
    await bank.connect(alice).sell(100, ethers.parseEther("0.97"));
    await bank.setSellEnabled(false);
    await expect(bank.connect(alice).sell(1, 0)).to.be.revertedWith("SELL_PAUSED");

    await bank.setDividendDistributionEnabled(false);
    await expect(bank.distributeWeeklyDividend(1)).to.be.revertedWith("DIVIDENDS_PAUSED");
  });

  it("distributes weekly USDT dividends in proportion to active stakes", async function () {
    await onut.approve(await bank.getAddress(), 100);
    await bank.stake(100);
    await onut.connect(alice).approve(await bank.getAddress(), 100);
    await bank.connect(alice).stake(100);
    await onut.connect(bob).approve(await bank.getAddress(), 300);
    await bank.connect(bob).stake(300);

    await usdt.approve(await bank.getAddress(), ethers.parseEther("100"));
    await bank.fundDividendPool(ethers.parseEther("100"));

    await expect(bank.distributeWeeklyDividend(ethers.parseEther("100")))
      .to.be.revertedWith("WEEK_NOT_COMPLETE");

    await ethers.provider.send("evm_increaseTime", [7 * 24 * 60 * 60]);
    await ethers.provider.send("evm_mine", []);
    await bank.distributeWeeklyDividend(ethers.parseEther("100"));

    expect(await bank.pendingDividend(deployer.address)).to.equal(ethers.parseEther("20"));
    expect(await bank.pendingDividend(alice.address)).to.equal(ethers.parseEther("20"));
    expect(await bank.pendingDividend(bob.address)).to.equal(ethers.parseEther("60"));

    await bank.connect(alice).claimDividend();
    expect(await usdt.balanceOf(alice.address)).to.equal(ethers.parseEther("1020"));
    expect(await bank.outstandingDividends()).to.equal(ethers.parseEther("80"));
  });

  it("enforces the stake lock and keeps the dividend reserve unavailable for sales", async function () {
    await onut.transfer(await bank.getAddress(), 500);
    await usdt.approve(await bank.getAddress(), ethers.parseEther("10"));
    await bank.fundDividendPool(ethers.parseEther("10"));

    await onut.approve(await bank.getAddress(), 100);
    await bank.stake(100);
    await expect(bank.withdraw()).to.be.revertedWith("STAKE_LOCKED");

    await onut.connect(alice).approve(await bank.getAddress(), 100);
    await expect(
      bank.connect(alice).sell(100, 0)
    ).to.be.revertedWith("INSUFFICIENT_USDT_LIQUIDITY");

    await ethers.provider.send("evm_increaseTime", [7 * 24 * 60 * 60]);
    await ethers.provider.send("evm_mine", []);
    await expect(bank.withdraw()).to.emit(bank, "Withdrawn").withArgs(deployer.address, 100);
  });

  it("allows the admin to pause each operation and change price and lock period", async function () {
    await expect(bank.setBasePrice(0)).to.be.revertedWith("ZERO_PRICE");
    await bank.setBasePrice(ethers.parseEther("0.02"));
    await bank.setMinimumStakingPeriod(30 * 24 * 60 * 60);
    await bank.setBuyEnabled(false);
    await bank.setSellEnabled(false);
    await bank.setDividendDistributionEnabled(false);

    expect(await bank.BASE_PRICE()).to.equal(ethers.parseEther("0.02"));
    expect(await bank.minimumStakingPeriod()).to.equal(30n * 24n * 60n * 60n);
    await expect(bank.connect(alice).setBasePrice(1)).to.be.revertedWith("ADMIN");
    await expect(bank.distributeWeeklyDividend(1)).to.be.revertedWith("DIVIDENDS_PAUSED");
  });
});
