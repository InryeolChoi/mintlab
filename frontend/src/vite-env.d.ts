/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Sepolia에 배포한 VibeMintNFT 주소. .env가 없으면 undefined */
  readonly VITE_CONTRACT_ADDRESS?: string;
  /** 카드 이미지 base URL 덮어쓰기 (선택) */
  readonly VITE_NFT_IMAGE_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
