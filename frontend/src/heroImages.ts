/** Hero card JPEG base URL — 워크숍 원본 저장소(uno-gilbert/VIBE-MINT)의 이미지를 사용. */
const GITHUB_BASE =
  "https://raw.githubusercontent.com/uno-gilbert/VIBE-MINT/main/assets/nft/images";

export const HERO_IMAGE_BASE = import.meta.env.VITE_NFT_IMAGE_BASE ?? GITHUB_BASE;

export const HERO_COUNT = 53;

export function heroImageUrl(heroIndex: number): string {
  return `${HERO_IMAGE_BASE}/${heroIndex % HERO_COUNT}.jpg`;
}
