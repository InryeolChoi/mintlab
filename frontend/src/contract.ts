import { zeroAddress, type Abi, type AbiParameter, type Address, type Hash } from "viem";

// VibeMintNFT ABI (프론트가 부를 함수·이벤트 목록)
// - solution 컨트랙트: maxSupply / mintPrice
// - prac 등 다른 이름 버전: MAX_SUPPLY / MINT_PRICE
//   → 둘 다 넣어 두고, App에서 읽히는 쪽을 씁니다.
// - 제네릭으로 이름·타입을 리터럴 그대로 남겨야 wagmi가 반환 타입을 추론합니다.
const view = <
  const TName extends string,
  const TOutput extends string,
  const TInputs extends readonly AbiParameter[] = readonly [],
>(
  name: TName,
  outputType: TOutput,
  inputs: TInputs = [] as unknown as TInputs
) =>
  ({
    type: "function",
    name,
    inputs,
    outputs: [{ name: "", type: outputType }],
    stateMutability: "view",
  }) as const;

const addressInput = [{ name: "", type: "address" }] as const;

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
] as const satisfies Abi;

const isAddressFormat = (value: string | undefined): value is Address =>
  value !== undefined && /^0x[0-9a-fA-F]{40}$/.test(value);

const envAddress = import.meta.env.VITE_CONTRACT_ADDRESS;

/** .env 값이 없거나 형식이 틀리면 zeroAddress (= 미설정) */
export const CONTRACT_ADDRESS: Address = isAddressFormat(envAddress) ? envAddress : zeroAddress;
export const HAS_CONTRACT_ADDRESS = CONTRACT_ADDRESS !== zeroAddress;

const ETHERSCAN = "https://sepolia.etherscan.io";

export const etherscan = {
  tx: (hash: Hash) => `${ETHERSCAN}/tx/${hash}`,
  address: (addr: Address) => `${ETHERSCAN}/address/${addr}`,
  nft: (contract: Address, tokenId: number) => `${ETHERSCAN}/nft/${contract}/${tokenId}`,
};
