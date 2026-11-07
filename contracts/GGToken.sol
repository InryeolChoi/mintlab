// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

// OpenZeppelin 5.1.0 (Remix에서 이 경로로 자동 다운로드됨)
import "@openzeppelin/contracts@5.1.0/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts@5.1.0/token/ERC20/extensions/ERC20Capped.sol";
import "@openzeppelin/contracts@5.1.0/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts@5.1.0/access/Ownable.sol";

/// @title GGToken
/// @notice Sepolia 테스트넷 교육용 ERC20. VibeMintNFT와 같은 구조를 ERC721 → ERC20으로 바꿔 본 실습
///         - 배포 시 owner에게 초기 물량 발행
///         - 이후 owner가 현재 공급량 한도(MAX_SUPPLY) 안에서 추가 발행
///         - 누구나 자기 토큰을 소각(burn) 가능
contract GGToken is ERC20, ERC20Capped, ERC20Burnable, Ownable {
    // ERC20은 decimals 기본값이 18이므로 10 ** 18을 곱해 "1개" 단위를 맞춤
    uint256 public constant MAX_SUPPLY = 1_000_000 * 10 ** 18; // 현재 공급량 한도: 100만 개
    uint256 public constant INITIAL_SUPPLY = 100_000 * 10 ** 18; // 배포 시 발행: 10만 개

    // 이름 "GGToken", 심볼 "GG", 배포한 사람이 owner(관리자)가 됨
    constructor() ERC20("GGToken", "GG") ERC20Capped(MAX_SUPPLY) Ownable(msg.sender) {
        _mint(msg.sender, INITIAL_SUPPLY);
    }

    /// @notice 관리자만 추가 발행. 한도를 넘으면 ERC20Capped가 되돌림(revert)
    /// @param amount GG의 최소 단위 기준. 10 GG면 10 * 10**18
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /// @dev ERC20과 ERC20Capped 둘 다 _update를 갖고 있어서 어느 쪽을 쓸지 명시 (한도 검사 포함)
    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Capped) {
        super._update(from, to, value);
    }
}
