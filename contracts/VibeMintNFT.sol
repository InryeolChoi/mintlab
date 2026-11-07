// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

// OpenZeppelin 5.1.0 (Remix에서 이 경로로 자동 다운로드됨)
import "@openzeppelin/contracts@5.1.0/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts@5.1.0/access/Ownable.sol";
// Stage 2 추가: 일시정지, 재진입 방지
import "@openzeppelin/contracts@5.1.0/utils/Pausable.sol";
import "@openzeppelin/contracts@5.1.0/utils/ReentrancyGuard.sol";

/// @title VibeMint NFT - Stage 0 (뼈대)
/// @notice Sepolia 테스트넷 교육용. Stage 1: 누구나 돈을 내고 mint 가능
///         Stage 2: 일시정지, 판매 스위치, 관리자 발행, 인출
contract VibeMintNFT is ERC721, Ownable, Pausable, ReentrancyGuard {
    // 전체 발행 한도: 100개로 고정 (constant = 배포 후 절대 못 바꿈)
    uint256 public constant MAX_SUPPLY = 100;

    // 지금까지 발행된 개수 (다음에 발행할 토큰 번호이기도 함: 0, 1, 2, ...)
    uint256 public totalMinted;

    // ===== Stage 1 추가 =====
    // 1개 가격: 0.001 ETH
    uint256 public constant MINT_PRICE = 0.001 ether;

    // 지갑 하나당 최대 발행 개수
    uint256 public constant MAX_PER_WALLET = 3;

    // 지갑별로 지금까지 몇 개 발행했는지 기록
    mapping(address => uint256) public mintedCount;

    // ===== Stage 2 추가 =====
    // 일반 판매 스위치 (기본: 켜짐)
    bool public publicMintEnabled = true;

    // ===== Stage 3 추가 =====
    // 한 번에 등록/해제할 수 있는 최대 주소 수
    uint256 public constant MAX_WHITELIST_BATCH = 200;

    // 허용된 지갑 목록 (true = 허용)
    mapping(address => bool) public whitelist;

    // 목록이 바뀔 때마다 남기는 기록
    event WhitelistUpdated(address indexed account, bool allowed);

    // 메타데이터 기본 주소 (예: "ipfs://CID/")
    string private _baseTokenURI;

    // 이름 "VibeMint", 심볼 "VMINT", 배포한 사람이 owner(관리자)가 됨
    constructor() ERC721("VibeMint", "VMINT") Ownable(msg.sender) {}

    /// @notice 관리자만 base URI를 바꿀 수 있음
    /// @param newBaseURI 끝에 "/"를 붙여 주세요. 예: "ipfs://CID/"
    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
    }

    /// @notice 현재 설정된 base URI 확인용
    function baseURI() external view returns (string memory) {
        return _baseTokenURI;
    }

    /// @dev OpenZeppelin의 tokenURI()가 이 값을 읽어서
    ///      "기본 주소 + 토큰번호" 를 만들어 줌 (예: ipfs://CID/1)
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    // ===== Stage 1 추가 =====

    /// @notice 누구나 0.001 ETH를 내고 NFT 1개를 발행
    /// @dev 더 낸 금액은 돌려줌. 지갑당 3개, 전체 100개 제한
    function mint() external payable whenNotPaused nonReentrant {
        // 1) 조건 확인
        require(publicMintEnabled, "Public mint disabled"); // Stage 2 추가
        _paidMintOne(); // Stage 3: 아래 공통 로직을 whitelistMint와 함께 씀
    }

    /// @dev 일반 mint와 whitelistMint가 같이 쓰는 "돈 내고 1개 발행" 로직 (Stage 1 로직 그대로)
    function _paidMintOne() private {
        require(msg.value >= MINT_PRICE, "Insufficient payment");
        require(totalMinted < MAX_SUPPLY, "Max supply reached");
        require(mintedCount[msg.sender] < MAX_PER_WALLET, "Wallet limit reached");

        // 2) 상태 먼저 갱신 (외부 호출 전에 기록 → 재진입 공격 방지)
        uint256 tokenId = totalMinted;
        totalMinted++;
        mintedCount[msg.sender]++;

        // 3) 안전하게 발행: 받는 쪽이 컨트랙트면 NFT를 받을 수 있는지 확인함
        _safeMint(msg.sender, tokenId);

        // 4) 더 낸 금액 돌려주기
        uint256 refund = msg.value - MINT_PRICE;
        if (refund > 0) {
            (bool ok, ) = payable(msg.sender).call{value: refund}("");
            require(ok, "Refund failed");
        }
    }

    // ===== Stage 2 추가 =====

    /// @notice 그냥 보낸 이더도 받기
    receive() external payable {}

    /// @notice 위급 시 발행 전부 멈춤 (관리자만)
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice 발행 재개 (관리자만)
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice 일반 판매 켜기/끄기 (관리자만)
    function setPublicMintEnabled(bool enabled) external onlyOwner {
        publicMintEnabled = enabled;
    }

    /// @notice 관리자가 원하는 주소에 무료로 여러 개 발행
    /// @dev 전체 100개 한도는 지킴. 지갑당 3개 한도와 mintedCount는 일반 판매용이라 적용 안 함
    function ownerMint(address to, uint256 quantity) external onlyOwner whenNotPaused nonReentrant {
        require(to != address(0), "Invalid recipient");
        require(quantity > 0, "Zero quantity");
        require(totalMinted + quantity <= MAX_SUPPLY, "Max supply reached");

        for (uint256 i = 0; i < quantity; i++) {
            uint256 tokenId = totalMinted;
            totalMinted++; // 외부 호출(_safeMint) 전에 기록
            _safeMint(to, tokenId);
        }
    }

    /// @notice 컨트랙트에 쌓인 이더를 관리자에게 전부 인출
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance");
        (bool ok, ) = payable(owner()).call{value: balance}("");
        require(ok, "Withdraw failed");
    }

    // ===== Stage 3 추가 =====

    /// @notice 여러 주소를 한 번에 허용(true) / 해제(false) (관리자만, 최대 200개)
    function setWhitelist(address[] calldata accounts, bool allowed) external onlyOwner {
        require(accounts.length <= MAX_WHITELIST_BATCH, "Batch too large");
        for (uint256 i = 0; i < accounts.length; i++) {
            address account = accounts[i];
            require(account != address(0), "Invalid address");
            whitelist[account] = allowed;
            emit WhitelistUpdated(account, allowed);
        }
    }

    /// @notice 허용된 지갑만 쓰는 발행. 일반 판매가 꺼져 있어도 가능, 일시정지 중엔 불가
    function whitelistMint() external payable whenNotPaused nonReentrant {
        require(whitelist[msg.sender], "Not whitelisted");
        _paidMintOne(); // 가격 0.001 ETH, 전체 100개, 지갑당 3개 한도 동일
    }
}
