# 나만의 NFT 만들기 실습

2026-11-07 NFT DApp 워크숍에서 Solidity로 토큰을 만들고 Sepolia에서 민팅을 실습했습니다.  
[원본 워크숍 자료](https://github.com/uno-gilbert/VIBE-MINT)  

## 구성

| 경로 | 내용 |
| --- | --- |
| [`contracts/VibeMintNFT.sol`](contracts/VibeMintNFT.sol) | ERC-721 NFT. 일반·화이트리스트·관리자 민팅, 발행 한도, 일시정지, 인출, ERC-4906 메타데이터 갱신 알림 |
| [`contracts/GGToken.sol`](contracts/GGToken.sol) | ERC-20 토큰. 초기 10만 GG 발행, 관리자의 추가 발행, 현재 공급량 한도 100만 GG, 소각 |
| [`frontend/`](frontend/) | React, wagmi, viem 기반 민팅 화면 |
| [학습 노트](docs/2026-11-07-workshop-notes.md) | 실습 중 떠올린 질문, 코드로 이해한 내용, 트러블슈팅 |
| [인터랙티브 실습](frontend/public/workshop-playground.html) | 호출 방식, 민팅 권한, NFT 메타데이터를 직접 바꿔 보는 HTML 실습 |

일반 민팅과 화이트리스트 민팅은 각각 0.001 ETH이며 두 경로를 합쳐 지갑당 최대 3개입니다. 일반 판매를 꺼도 허용된 지갑은 화이트리스트 민팅을 할 수 있습니다. `pause()`는 관리자 민팅을 포함한 세 경로를 모두 멈춥니다.

## 실행

1. Remix에서 Solidity 0.8.31과 OpenZeppelin 5.1.0으로 [VibeMintNFT](contracts/VibeMintNFT.sol)를 컴파일하고 Sepolia에 배포합니다.
2. `frontend/.env`의 `VITE_CONTRACT_ADDRESS`에 배포한 주소를 설정하고 프론트엔드를 실행합니다.

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

3. 브라우저에서 [민팅 화면](http://localhost:5173/)을 열고 MetaMask를 Sepolia에 연결합니다. 온체인 메타데이터도 보려면 배포 계정으로 `setBaseURI("ipfs://<메타데이터 CID>/")`를 호출한 뒤 발행된 토큰의 `tokenURI(tokenId)`를 확인합니다.

인터랙티브 실습은 [localhost:5173/workshop-playground.html](http://localhost:5173/workshop-playground.html)에서 볼 수 있습니다. HTML 파일을 내려받아 브라우저에서 직접 열어도 됩니다. 실습 페이지에는 지갑 연결이나 컨트랙트 주소가 필요 없습니다.

## Sepolia 실습 결과

| 배포 주소 | 호출 | 영수증에서 확인한 결과 |
| --- | --- | --- |
| [`0x5d0e…b798`](https://sepolia.etherscan.io/address/0x5d0ec7059f4e4eeb34948c2bc8638871b5cdb798) | `unpause()` | [성공, `Unpaused` 이벤트](https://sepolia.etherscan.io/tx/0xdeda688e8621041fcd7aff9c1d071c50682b1f4fd0ae4534cbf8379b4e96fbbf) |
| [`0x5d0e…b798`](https://sepolia.etherscan.io/address/0x5d0ec7059f4e4eeb34948c2bc8638871b5cdb798) | `ownerMint()` | [성공, 토큰 #1 발행](https://sepolia.etherscan.io/tx/0x251bdb65c6a85427bc3a44d871f10b23170e22f870dde4025e4d120cdf4e9d9f) |
| [`0x908b…a7c1`](https://sepolia.etherscan.io/address/0x908b3b2f279718528fac092084928ab25027a7c1) | `whitelistMint()` | [성공, 토큰 #0 발행](https://sepolia.etherscan.io/tx/0x241919e2e16a12e79f8c78ffa73af3f702c8cc24fe42667200ec1fe7f5fc205c) |

표는 워크숍 당시 두 배포의 기록입니다. 현재 저장소 소스와 배포 바이트코드의 일치 여부는 확인하지 않았습니다. `Public mint disabled`는 전송 전 가스 추정에서 확인한 메시지입니다. 별도 지갑으로 한 권한 검증은 완료하지 못했습니다.
