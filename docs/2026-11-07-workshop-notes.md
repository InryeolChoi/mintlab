# 2026-11-07 Ethereum·Solidity·NFT 워크숍 노트

실습 대화에서 확인되는 기술 질문을 요약했다. Sepolia에서 관찰한 결과와 현재 소스에서 읽은 동작을 구분했다.

## Solidity에 `main()`이 없는데 함수는 어떻게 실행될까?

**이해한 것.** 배포 트랜잭션이 생성자를 실행한다. 배포 후에는 호출 데이터 앞 4바이트의 함수 셀렉터를 보고 컨트랙트가 실행할 함수를 선택한다. 이 코드에 빈 호출 데이터와 함께 ETH를 보내면 `receive()`가 실행되어 ETH를 받고, 토큰은 발행되지 않는다.

**깨달은 것.** Spring에서는 애플리케이션이 떠 있는 동안 HTTP 요청을 라우팅하고 PostgreSQL에 상태를 저장할 수 있다. 이 실습에서는 지갑과 프론트엔드가 RPC를 통해 노드에 요청하고, EVM이 배포된 컨트랙트의 코드를 실행한다. 체인에 포함된 성공 트랜잭션이 공유 상태를 바꾼다. [Ethereum 스마트 컨트랙트](https://ethereum.org/en/developers/docs/smart-contracts/) · [Solidity의 `receive()`](https://docs.soliditylang.org/en/latest/contracts.html#receive-ether-function)

## 상태 조회와 실제 민팅은 어떻게 다를까?

**이해한 것.** `ownerOf(tokenId)`는 읽기 호출로 실행해 현재 소유자를 확인할 수 있다. 프론트엔드는 유료 민팅을 먼저 시뮬레이션해 거절 사유를 보여 주고, 사용자가 승인하면 지갑이 트랜잭션을 전송한다. 이후 영수증의 `Transfer` 로그에서 새 토큰 ID를 찾는다.

**깨달은 것.** 시뮬레이션과 가스 추정은 체인에 상태를 남기지 않는다. 시뮬레이션 후 판매 상태가 바뀔 수도 있어서 전송 후 영수증에서 성공과 발행 이벤트를 확인해야 한다. `msg.value`로 보낸 민팅 대금과 실행 수수료인 가스비도 따로 봐야 한다. 0.001 ETH는 1,000,000,000,000,000 wei다. [프론트엔드 호출 흐름](../frontend/src/App.tsx#L135) · [Ethereum JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/)

## 일반 판매 스위치와 일시정지는 무엇을 막을까?

**이해한 것.** `mint()`는 일반 판매 스위치를 확인한다. `whitelistMint()`는 호출자가 허용 목록에 있는지 확인한다. 둘 다 같은 유료 발행 로직을 사용하며 가격은 0.001 ETH, 합산 한도는 지갑당 3개, 전체 한도는 100개다. `ownerMint()`는 관리자만 호출할 수 있고, 민팅 대금 없이 전체 한도 안에서 발행한다. 일시정지 중에는 세 발행 경로가 모두 멈춘다.

**깨달은 것.** 일반 판매를 꺼 둔 상태에서도 등록된 주소는 화이트리스트로 발행할 수 있다. 관리자 권한이 있어도 일시정지 중에는 발행할 수 없다. 유료 발행에서는 가격·한도를 검사하고 카운터를 먼저 갱신한 다음 `_safeMint()`와 필요한 환불을 호출한다. 관리자만 할 수 있는 작업과 외부 호출 전에 해야 하는 상태 갱신을 코드에서 따로 확인할 수 있었다. [VibeMintNFT 코드](../contracts/VibeMintNFT.sol#L53)

## 오류가 났을 때 어느 단계부터 확인해야 할까?

| 실습에서 본 증상 | 확인할 것 |
| --- | --- |
| `insufficient funds` | Sepolia 지갑에 전송할 ETH와 예상 가스비를 감당할 잔액이 있는지 확인한다. |
| `EnforcedPause` | `paused()`를 읽어 발행이 중지됐는지 확인한다. |
| `Public mint disabled` | 일반 판매 스위치와 호출한 함수를 확인한다. 이 실습에서는 가스 추정 단계에서 관찰했다. |
| `invalid account` | 먼저 지갑 연결, 선택 계정, 네트워크를 확인한다. WalletConnect 문제로 별도 계정 권한 검증은 완료하지 못했다. |
| `receive()`를 눌렀거나 Remix의 `Value` 단위를 잘못 고름 | 호출할 함수가 `mint()` 또는 `whitelistMint()`인지, `Value`가 0.001 ETH에 맞는지 확인한다. 빈 데이터로 보낸 ETH는 발행 없이 수신될 수 있다. |

`unpause()`, `ownerMint()`, `whitelistMint()`의 성공 기록은 [README의 Sepolia 표](../README.md#sepolia-실습-결과)에 남겼다. 앞의 두 호출과 화이트리스트 호출은 서로 다른 배포에 속한다.

## 같은 이미지나 IPFS CID로 다른 NFT를 만들 수 있을까?

**이해한 것.** 한 네트워크에서 ERC-721 토큰은 컨트랙트 주소와 토큰 ID의 조합으로 구분한다. 서로 다른 토큰이 같은 이미지나 메타데이터 CID를 참조할 수 있다. CID는 콘텐츠를 가리키며 그 콘텐츠의 원작자를 식별하지 않는다.

**깨달은 것.** `ownerOf()`와 발행·이전 기록으로 확인하는 것은 토큰의 소유권과 이력이다. 어떤 주소가 먼저 발행했다는 기록만으로는 그 주소가 원작자의 것인지 알 수 없다. 이 코드에서는 관리자가 `setBaseURI()`로 기존 토큰의 메타데이터 경로를 바꿀 수 있고, 현재 버전은 이미 발행한 토큰에 대해 ERC-4906 갱신 이벤트를 남긴다. 경로가 바뀌어도 같은 컨트랙트의 같은 토큰 ID가 가리키는 토큰의 정체성은 유지된다. [ERC-721](https://eips.ethereum.org/EIPS/eip-721) · [ERC-4906](https://eips.ethereum.org/EIPS/eip-4906) · [IPFS 콘텐츠 주소 지정](https://docs.ipfs.tech/concepts/content-addressing/)

## ERC-20으로 바꾸면 무엇을 세게 될까?

NFT는 ID별 소유자를 조회한다. `GGToken`은 주소별 수량을 최소 단위의 정수로 기록하며, 이 컨트랙트에서는 1 GG를 `10**18` 최소 단위로 표현한다. 현재 코드는 처음에 10만 GG를 발행하고 관리자가 추가 발행할 수 있게 한다. 100만 GG 한도는 현재 공급량에 적용되므로 소각으로 줄어든 만큼 다시 발행할 여지가 생긴다. [GGToken 코드](../contracts/GGToken.sol) · [ERC-20](https://eips.ethereum.org/EIPS/eip-20)

[인터랙티브 실습 HTML](../frontend/public/workshop-playground.html)에서 호출 방식, 민팅 조건, 메타데이터 경로를 바꿔 볼 수 있다.
