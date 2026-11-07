// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

// OpenZeppelin 5.1.0 (Remix에서 이 경로로 자동 다운로드됨)
import "@openzeppelin/contracts@5.1.0/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts@5.1.0/access/Ownable.sol";

/// @title GGToken - Stage 0 (뼈대)
/// @notice Sepolia 테스트넷 교육용. VibeMintNFT와 같은 구조에서 ERC721 → ERC20으로 교체
contract GGToken is ERC20, Ownable {
    // 전체 발행 한도: 1,000,000개로 고정 (constant = 배포 후 절대 못 바꿈)
    // ERC20은 decimals 기본값이 18이므로 10 ** 18을 곱해 "1개" 단위를 맞춤
    uint256 public constant MAX_SUPPLY = 1_000_000 * 10 ** 18;

    // 이름 "GGToken", 심볼 "GG", 배포한 사람이 owner(관리자)가 됨
    // 배포하는 순간 owner에게 한도만큼 전량 발행
    constructor() ERC20("GGToken", "GG") Ownable(msg.sender) {
        _mint(msg.sender, MAX_SUPPLY);
    }
}
