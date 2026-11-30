const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const net = await hre.ethers.provider.getNetwork();
  console.log(`Deploying OnetoriaPUsdtVault to chainId=${net.chainId} from ${deployer.address}`);

  const usdt = process.env.USDT_ADDRESS || "0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3";
  const admin = process.env.ADMIN_ADDRESS || deployer.address;
  const voucherSigner = process.env.VOUCHER_SIGNER_ADDRESS || deployer.address;

  const guardians = [
    process.env.GUARDIAN_1,
    process.env.GUARDIAN_2,
    process.env.GUARDIAN_3,
    process.env.GUARDIAN_4,
    process.env.GUARDIAN_5
  ];

  if (guardians.some((g) => !g || !hre.ethers.isAddress(g))) {
    throw new Error("Please configure all 5 valid GUARDIAN_1..GUARDIAN_5 addresses in .env");
  }

  const userDailyLimit = hre.ethers.parseUnits(process.env.USER_DAILY_LIMIT_USDT || "500", 18);
  const globalDailyLimit = hre.ethers.parseUnits(process.env.GLOBAL_DAILY_LIMIT_USDT || "10000", 18);
  const minWithdrawal = hre.ethers.parseUnits(process.env.MIN_WITHDRAWAL_USDT || "1", 18);
  const maxWithdrawal = hre.ethers.parseUnits(process.env.MAX_WITHDRAWAL_USDT || "500", 18);

  const Factory = await hre.ethers.getContractFactory("OnetoriaPUsdtVault");
  const vault = await Factory.deploy(
    usdt,
    admin,
    voucherSigner,
    guardians,
    userDailyLimit,
    globalDailyLimit,
    minWithdrawal,
    maxWithdrawal
  );
  await vault.waitForDeployment();

  const addr = await vault.getAddress();
  console.log("========================================");
  console.log("OnetoriaPUsdtVault deployed:", addr);
  console.log("USDT:", usdt);
  console.log("Admin:", admin);
  console.log("VoucherSigner:", voucherSigner);
  console.log("Guardians (3-of-5):", guardians);
  console.log("========================================");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
