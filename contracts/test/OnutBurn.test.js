const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("OnutBurn", function () {
  let owner;
  let alice;
  let onut;
  let burn;
  const itemId = ethers.id("rare-item");
  const itemActionId = ethers.id("item-purchase-1");
  const tournamentId = ethers.id("tournament-1");
  const tournamentActionId = ethers.id("tournament-create-1");

  beforeEach(async function () {
    [owner, alice] = await ethers.getSigners();

    const Onut = await ethers.getContractFactory("Onut");
    onut = await Onut.deploy();
    await onut.waitForDeployment();

    const OnutBurn = await ethers.getContractFactory("OnutBurn");
    burn = await OnutBurn.deploy(await onut.getAddress(), owner.address, 200);
    await burn.waitForDeployment();

    await onut.transfer(alice.address, 1_000);
    await burn.setItemFee(itemId, 25);
  });

  it("sinks the configured item fee and records the payment", async function () {
    const burnAddress = await burn.BURN_ADDRESS();
    const totalSupplyBefore = await onut.totalSupply();
    await onut.connect(alice).approve(await burn.getAddress(), 25);

    await expect(burn.connect(alice).payForItemPurchase(itemId, itemActionId, 25))
      .to.emit(burn, "OnutBurned")
      .withArgs(alice.address, 0, itemActionId, itemId, 25);

    expect(await onut.balanceOf(alice.address)).to.equal(975);
    expect(await onut.balanceOf(burnAddress)).to.equal(25);
    expect(await onut.balanceOf(await burn.getAddress())).to.equal(0);
    expect(await onut.totalSupply()).to.equal(totalSupplyBefore);
    expect(await burn.totalBurned()).to.equal(25);
    expect(await burn.totalBurnedByAction(0)).to.equal(25);
    expect(await burn.totalBurnedByUser(alice.address)).to.equal(25);
    expect(await burn.actionCount(0)).to.equal(1);
  });

  it("rejects stale fees and prevents replaying an action id", async function () {
    await expect(
      burn.connect(alice).payForItemPurchase(itemId, itemActionId, 20)
    ).to.be.revertedWithCustomError(burn, "FeeChanged").withArgs(20, 25);

    await onut.connect(alice).approve(await burn.getAddress(), 50);
    await burn.connect(alice).payForItemPurchase(itemId, itemActionId, 25);
    await expect(
      burn.connect(alice).payForItemPurchase(itemId, itemActionId, 25)
    ).to.be.revertedWithCustomError(burn, "ActionAlreadyProcessed");

    expect(await burn.totalBurned()).to.equal(25);
    expect(await onut.balanceOf(alice.address)).to.equal(975);
  });

  it("sinks and accounts for tournament creation fees separately", async function () {
    const burnAddress = await burn.BURN_ADDRESS();
    await onut.connect(alice).approve(await burn.getAddress(), 200);

    await expect(
      burn.connect(alice).payForTournamentCreation(tournamentId, tournamentActionId, 200)
    )
      .to.emit(burn, "OnutBurned")
      .withArgs(alice.address, 1, tournamentActionId, tournamentId, 200);

    expect(await onut.balanceOf(burnAddress)).to.equal(200);
    expect(await burn.totalBurned()).to.equal(200);
    expect(await burn.totalBurnedByAction(1)).to.equal(200);
    expect(await burn.actionCount(1)).to.equal(1);
  });

  it("lets only the owner change fees and pause payments", async function () {
    await expect(burn.connect(alice).setItemFee(itemId, 30))
      .to.be.revertedWithCustomError(burn, "OwnableUnauthorizedAccount")
      .withArgs(alice.address);

    await burn.pause();
    await expect(
      burn.connect(alice).payForItemPurchase(itemId, itemActionId, 25)
    ).to.be.revertedWithCustomError(burn, "EnforcedPause");

    await burn.unpause();
    await burn.setItemFee(itemId, 30);
    expect(await burn.itemFees(itemId)).to.equal(30);
  });
});
