const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const net = await hre.ethers.provider.getNetwork();
  console.log(`Deploying OnutMagicStoneBridge to chainId=${net.chainId} from ${deployer.address}`);

  const onut = process.env.ONUT_TOKEN_ADDRESS || "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";
  const admin = process.env.ADMIN_ADDRESS || deployer.address;
  const voucherSigner = process.env.VOUCHER_SIGNER_ADDRESS || deployer.address;

  // ONUT has 0 decimals (integer units): 100,000 ONUT/user/day, 1,000,000 ONUT/global/day
  const userDailyClaimLimit = BigInt(process.env.ONUT_STONE_USER_DAILY_LIMIT || "100000");
  const globalDailyClaimLimit = BigInt(process.env.ONUT_STONE_GLOBAL_DAILY_LIMIT || "1000000");

  const Factory = await hre.ethers.getContractFactory("OnutMagicStoneBridge");
  const bridge = await Factory.deploy(
    onut,
    admin,
    voucherSigner,
    userDailyClaimLimit,
    globalDailyClaimLimit
  );
  await bridge.waitForDeployment();

  const addr = await bridge.getAddress();
  console.log("========================================");
  console.log("OnutMagicStoneBridge deployed:", addr);
  console.log("ONUT Token:", onut);
  console.log("Admin:", admin);
  console.log("VoucherSigner:", voucherSigner);
  console.log("Limits (user/global daily):", userDailyClaimLimit.toString(), "/", globalDailyClaimLimit.toString());
  console.log("========================================");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
