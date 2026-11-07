// VibeMintNFT ABI (프론트가 부를 함수·이벤트 목록)
// - solution 컨트랙트: maxSupply / mintPrice
// - prac 등 다른 이름 버전: MAX_SUPPLY / MINT_PRICE
//   → 둘 다 넣어 두고, App에서 읽히는 쪽을 씁니다.
const view = (name, outputType, inputs = []) => ({
  type: "function",
  name,
  inputs,
  outputs: [{ name: "", type: outputType }],
  stateMutability: "view",
});

const addressInput = [{ name: "", type: "address" }];

export const vibeMintAbi = [
  // 쓰기 (payable mint)
  { type: "function", name: "mint", inputs: [], outputs: [], stateMutability: "payable" },
  { type: "function", name: "whitelistMint", inputs: [], outputs: [], stateMutability: "payable" },

  // 읽기
  view("totalMinted", "uint256"),
  view("maxSupply", "uint256"),
  view("MAX_SUPPLY", "uint256"),
  view("mintPrice", "uint256"),
  view("MINT_PRICE", "uint256"),
  view("MAX_PER_WALLET", "uint256"),
  view("paused", "bool"),
  view("publicMintEnabled", "bool"),
  view("mintedCount", "uint256", addressInput),
  view("whitelist", "bool", addressInput),
  view("balanceOf", "uint256", addressInput),
  view("ownerOf", "address", [{ name: "tokenId", type: "uint256" }]),

  // 이벤트: mint 영수증에서 새 tokenId 꺼낼 때 사용
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },

  // OpenZeppelin 커스텀 에러 (revert 이유를 사람이 읽을 수 있게)
  { type: "error", name: "EnforcedPause", inputs: [] },
  {
    type: "error",
    name: "ERC721InvalidReceiver",
    inputs: [{ name: "receiver", type: "address" }],
  },
];

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;

const ETHERSCAN = "https://sepolia.etherscan.io";

export const etherscan = {
  tx: (hash) => `${ETHERSCAN}/tx/${hash}`,
  address: (addr) => `${ETHERSCAN}/address/${addr}`,
  nft: (contract, tokenId) => `${ETHERSCAN}/nft/${contract}/${tokenId}`,
};
