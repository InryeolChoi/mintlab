// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

// OpenZeppelin 5.1.0 (Remix에서 이 경로로 자동 다운로드됨)
import "@openzeppelin/contracts@5.1.0/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts@5.1.0/access/Ownable.sol";
import "@openzeppelin/contracts@5.1.0/utils/Pausable.sol";
import "@openzeppelin/contracts@5.1.0/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts@5.1.0/interfaces/IERC4906.sol";

/// @title VibeMint NFT
/// @notice Sepolia 테스트넷 교육용 ERC721.
///         - Stage 1: 누구나 0.001 ETH를 내고 mint (전체 100개, 지갑당 3개)
///         - Stage 2: 일시정지, 일반 판매 스위치, 관리자 발행, 인출
///         - Stage 3: 화이트리스트 발행
/// @dev revert 메시지 문자열은 프론트엔드(App.jsx)가 한국어 안내로 바꿔 보여 주므로 바꾸지 말 것.
contract VibeMintNFT is ERC721, IERC4906, Ownable, Pausable, ReentrancyGuard {
    // ===== 발행 규칙 (constant = 배포 후 절대 못 바꿈) =====
    uint256 public constant MAX_SUPPLY = 100;
    uint256 public constant MINT_PRICE = 0.001 ether;
    uint256 public constant MAX_PER_WALLET = 3;
    uint256 public constant MAX_WHITELIST_BATCH = 200;

    // ===== 상태 =====
    /// @notice 지금까지 발행된 개수 = 다음에 발행할 tokenId (0, 1, 2, ...)
    uint256 public totalMinted;

    /// @notice 지갑별 유료 발행 개수 (ownerMint는 포함 안 됨)
    mapping(address => uint256) public mintedCount;

    /// @notice 일반 판매 스위치 (기본: 켜짐). 꺼져도 whitelistMint는 가능
    bool public publicMintEnabled = true;

    /// @notice 화이트리스트 (true = 허용)
    mapping(address => bool) public whitelist;

    // 메타데이터 기본 주소 (예: "ipfs://CID/") → tokenURI(n) = base + n
    string private _baseTokenURI;

    // ===== 이벤트 =====
    event WhitelistUpdated(address indexed account, bool allowed);
    event PublicMintEnabledUpdated(bool enabled);
    event BaseURIUpdated(string newBaseURI);
    event Withdrawn(address indexed to, uint256 amount);

    // 이름 "VibeMint", 심볼 "VMINT", 배포한 사람이 owner(관리자)가 됨
    constructor() ERC721("VibeMint", "VMINT") Ownable(msg.sender) {}

    // ============================================================
    // 발행
    // ============================================================

    /// @notice 누구나 0.001 ETH를 내고 NFT 1개를 발행 (더 낸 금액은 환불)
    function mint() external payable whenNotPaused nonReentrant {
        require(publicMintEnabled, "Public mint disabled");
        _paidMintOne();
    }

    /// @notice 화이트리스트 지갑 전용 발행. 일반 판매가 꺼져 있어도 가능, 일시정지 중엔 불가
    function whitelistMint() external payable whenNotPaused nonReentrant {
        require(whitelist[msg.sender], "Not whitelisted");
        _paidMintOne();
    }

    /// @notice 관리자가 원하는 주소에 무료로 여러 개 발행
    /// @dev 전체 한도는 지킴. 지갑당 한도와 mintedCount는 유료 판매용이라 적용 안 함
    function ownerMint(address to, uint256 quantity) external onlyOwner whenNotPaused nonReentrant {
        require(to != address(0), "Invalid recipient");
        require(quantity > 0, "Zero quantity");
        require(totalMinted + quantity <= MAX_SUPPLY, "Max supply reached");

        for (uint256 i = 0; i < quantity; i++) {
            _safeMint(to, totalMinted++); // 외부 호출 전에 카운터 증가
        }
    }

    /// @dev mint / whitelistMint 공통: "돈 내고 1개 발행"
    ///      Checks → Effects → Interactions 순서로 재진입을 막음
    function _paidMintOne() private {
        // 1) Checks
        require(msg.value >= MINT_PRICE, "Insufficient payment");
        require(totalMinted < MAX_SUPPLY, "Max supply reached");
        require(mintedCount[msg.sender] < MAX_PER_WALLET, "Wallet limit reached");

        // 2) Effects
        uint256 tokenId = totalMinted++;
        mintedCount[msg.sender]++;

        // 3) Interactions: 받는 쪽이 컨트랙트면 NFT를 받을 수 있는지 확인 후 발행
        _safeMint(msg.sender, tokenId);

        // 더 낸 금액 돌려주기
        uint256 refund = msg.value - MINT_PRICE;
        if (refund > 0) {
            (bool ok, ) = payable(msg.sender).call{value: refund}("");
            require(ok, "Refund failed");
        }
    }

    // ============================================================
    // 관리자 설정
    // ============================================================

    /// @notice 위급 시 모든 발행 정지
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice 발행 재개
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice 일반 판매 켜기/끄기
    function setPublicMintEnabled(bool enabled) external onlyOwner {
        publicMintEnabled = enabled;
        emit PublicMintEnabledUpdated(enabled);
    }

    /// @notice 여러 주소를 한 번에 허용(true) / 해제(false) (최대 200개)
    function setWhitelist(address[] calldata accounts, bool allowed) external onlyOwner {
        require(accounts.length <= MAX_WHITELIST_BATCH, "Batch too large");
        for (uint256 i = 0; i < accounts.length; i++) {
            address account = accounts[i];
            require(account != address(0), "Invalid address");
            whitelist[account] = allowed;
            emit WhitelistUpdated(account, allowed);
        }
    }

    /// @notice 메타데이터 기본 주소 변경. 끝에 "/"를 붙여 주세요 (예: "ipfs://CID/")
    /// @dev ERC-4906 이벤트를 남겨 OpenSea 등 마켓이 메타데이터를 새로 읽게 함
    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
        if (totalMinted > 0) {
            emit BatchMetadataUpdate(0, totalMinted - 1);
        }
    }

    /// @notice 컨트랙트에 쌓인 이더를 관리자에게 전부 인출
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance");
        address to = owner();
        (bool ok, ) = payable(to).call{value: balance}("");
        require(ok, "Withdraw failed");
        emit Withdrawn(to, balance);
    }

    // ============================================================
    // 조회 / 내부 override
    // ============================================================

    /// @notice 현재 설정된 base URI
    function baseURI() external view returns (string memory) {
        return _baseTokenURI;
    }

    /// @dev OpenZeppelin tokenURI()가 이 값 + tokenId 로 주소를 만듦 (예: ipfs://CID/1)
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    /// @dev ERC-4906(메타데이터 갱신 알림) 지원을 마켓에 알림
    function supportsInterface(bytes4 interfaceId) public view override(ERC721, IERC165) returns (bool) {
        return interfaceId == bytes4(0x49064906) || super.supportsInterface(interfaceId);
    }

    /// @notice 그냥 보낸 이더도 받기 (withdraw로 인출 가능)
    receive() external payable {}
}
