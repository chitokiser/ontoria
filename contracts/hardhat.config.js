require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const DEPLOYER_PK = process.env.DEPLOYER_PRIVATE_KEY || "";
const accounts = DEPLOYER_PK ? [DEPLOYER_PK] : [];

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: false
    }
  },
  paths: {
    sources: ".",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  networks: {
    hardhat: {
      chainId: 31337
    },
    opbnbTestnet: {
      url: process.env.OPBNB_TESTNET_RPC || "https://opbnb-testnet-rpc.bnbchain.org",
      chainId: 5611,
      accounts,
      gasPrice: 1000000000 // 1 gwei
    },
    opbnbMainnet: {
      url: process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org",
      chainId: 204,
      accounts,
      gasPrice: 1000000000 // 1 gwei (opBNB ultra-low gas)
    }
  }
};
