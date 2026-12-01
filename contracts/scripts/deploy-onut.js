const hre = require("hardhat");
require("dotenv").config();

const NETWORK_CHAIN_IDS = {
  opbnbMainnet: 204n,
  opbnbTestnet: 5611n
};

async function main() {
  const expectedChainId = NETWORK_CHAIN_IDS[hre.network.name];
  if (expectedChainId === undefined) {
    throw new Error(`Unsupported deployment network: ${hre.network.name}`);
  }

  const network = await hre.ethers.provider.getNetwork();
  if (network.chainId !== expectedChainId) {
    throw new Error(`Expected chain ID ${expectedChainId}, received ${network.chainId}`);
  }

  const [deployer] = await hre.ethers.getSigners();
  const usdtAddress = process.env.USDT_ADDRESS || "0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3";
  const minimumStakingPeriod = BigInt(process.env.ONUT_MIN_STAKING_PERIOD_SECONDS || "10368000");

  if (!hre.ethers.isAddress(usdtAddress) || usdtAddress === hre.ethers.ZeroAddress) {
    throw new Error("USDT_ADDRESS must be a non-zero address");
  }
  if ((await hre.ethers.provider.getCode(usdtAddress)) === "0x") {
    throw new Error(`No contract code at USDT_ADDRESS ${usdtAddress}`);
  }
  const usdt = new hre.ethers.Contract(
    usdtAddress,
    ["function decimals() view returns (uint8)", "function symbol() view returns (string)"],
    hre.ethers.provider
  );
  const [usdtDecimals, usdtSymbol] = await Promise.all([usdt.decimals(), usdt.symbol()]);
  if (Number(usdtDecimals) !== 18 || usdtSymbol !== "USDT") {
    throw new Error(`Expected 18-decimal USDT, found ${usdtSymbol} with ${usdtDecimals} decimals`);
  }

  console.log(`Deploying ONUT contracts to ${hre.network.name} (${network.chainId}) from ${deployer.address}`);

  const Onut = await hre.ethers.getContractFactory("Onut");
  const onut = await Onut.deploy();
  await onut.waitForDeployment();
  const onutAddress = await onut.getAddress();
  console.log("Onut deployed:", onutAddress);
  console.log("Onut deployment transaction:", onut.deploymentTransaction().hash);

  const OnutBank = await hre.ethers.getContractFactory("OnutBank");
  const bank = await OnutBank.deploy(
    onutAddress,
    usdtAddress,
    minimumStakingPeriod,
    true,
    true,
    true
  );
  await bank.waitForDeployment();

  console.log("OnutBank deployed:", await bank.getAddress());
  console.log("OnutBank deployment transaction:", bank.deploymentTransaction().hash);
  console.log("USDT:", usdtAddress);
  console.log("Bank admin:", deployer.address);
  console.log("Minimum staking period (seconds):", minimumStakingPeriod.toString());
  console.log("Trading and dividend distribution are enabled; pool funding is not included.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
