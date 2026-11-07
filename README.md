# VibeMint 실습

2026-11-07 블록체인(NFT DApp) 워크숍에서 실습한 코드입니다.
원본 워크숍 자료: [uno-gilbert/VIBE-MINT](https://github.com/uno-gilbert/VIBE-MINT)

> Sepolia 테스트넷 교육용 코드입니다.

## 구성

| 경로 | 내용 |
| --- | --- |
| `contracts/VibeMintNFT.sol` | ERC721 NFT — 발행 한도, 유료 mint, 지갑당 제한, 일시정지, 재진입 방지, 인출 |
| `contracts/GGToken.sol` | ERC20 토큰 — 같은 구조를 ERC20으로 바꿔 본 실습 |
| `frontend/` | React + wagmi + viem 민팅 DApp |

## 실행

1. Remix에서 `contracts/VibeMintNFT.sol`을 Sepolia에 배포 (OpenZeppelin 5.1.0)
2. 프론트엔드 실행

```bash
cd frontend
cp .env.example .env   # VITE_CONTRACT_ADDRESS에 배포한 주소 입력
npm install
npm run dev
```
