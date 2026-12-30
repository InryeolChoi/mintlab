import { http, createConfig } from "wagmi";
import { sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

export const config = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: {
    [sepolia.id]: http(),
  },
});

// useAccount·useBalance 같은 wagmi 훅이 이 설정의 체인 타입을 쓰도록 등록
declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}

export const SEPOLIA_CHAIN_ID = sepolia.id;
