# 나만의 NFT 만들기 실습

2026-11-07 블록체인(NFT DApp) 워크숍에서 실습한 코드.  

## 구성

| 경로 | 내용 |
| --- | --- |
| `contracts/VibeMintNFT.sol` | ERC721 NFT — 발행 한도, 유료 mint(초과금 환불), 지갑당 제한, 화이트리스트, 일시정지, 재진입 방지, 인출, ERC-4906 메타데이터 갱신 알림 |
| `contracts/GGToken.sol` | ERC20 토큰 — 초기 10만 개 발행, owner 추가 발행(한도 100만 개), 소각(burn) |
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
