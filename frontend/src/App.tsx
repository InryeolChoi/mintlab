import {
  useAccount,
  useBalance,
  useConnect,
  useDisconnect,
  useReadContracts,
  useSimulateContract,
  useSwitchChain,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  BaseError,
  ContractFunctionRevertedError,
  UserRejectedRequestError,
  formatEther,
  parseEther,
  parseEventLogs,
  zeroAddress,
} from "viem";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { vibeMintAbi, CONTRACT_ADDRESS, HAS_CONTRACT_ADDRESS, etherscan } from "./contract";
import { SEPOLIA_CHAIN_ID } from "./wagmi";
import { TxHashLink } from "./TxHashLink";
import { HeroCardPreview } from "./HeroCardPreview";

const FALLBACK_PRICE = parseEther("0.001");

// 컨트랙트 revert 메시지 → 쉬운 한국어
const REVERT_REASONS: Record<string, string> = {
  "Insufficient payment": "보낸 금액이 가격보다 적어요.",
  "Max supply reached": "100개가 모두 발행됐어요 (매진).",
  "Wallet limit reached": "이 지갑은 이미 최대 개수(3개)를 발행했어요.",
  "Public mint disabled": "관리자가 일반 판매를 꺼 두었어요.",
  "Not whitelisted": "화이트리스트에 없는 지갑이에요.",
  "Refund failed": "남은 금액 환불에 실패했어요.",
  EnforcedPause: "관리자가 발행을 일시정지해 두었어요.",
  ERC721InvalidReceiver: "이 주소는 NFT를 받을 수 없는 컨트랙트예요.",
};

/** wagmi/viem 에러를 화면에 보여줄 한 줄로 바꿈 */
function explainError(err: Error | null | undefined): string | null {
  if (!err) return null;
  if (!(err instanceof BaseError)) return err.message;

  const rejected = err.walk(
    (e) => e instanceof UserRejectedRequestError || (e as { code?: unknown } | null)?.code === 4001
  );
  if (rejected || /user (rejected|denied)/i.test(err.message)) {
    return "MetaMask에서 승인하지 않았어요 (거부했거나 팝업을 닫았어요). 다시 눌러 팝업에서 「확인」을 눌러 주세요.";
  }

  const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
  if (revert instanceof ContractFunctionRevertedError) {
    const key = revert.reason ?? revert.data?.errorName;
    return (key && REVERT_REASONS[key]) ?? `컨트랙트가 거절했어요: ${key ?? "알 수 없는 이유"}`;
  }

  if (err.walk((e) => e instanceof Error && e.name === "InsufficientFundsError")) {
    return "Sepolia ETH가 부족해요 (가격 + 가스비). Faucet으로 충전해 주세요.";
  }

  return err.shortMessage ?? err.message;
}

type ReadResult<T> =
  | { status: "success"; result: T; error?: undefined }
  | { status: "failure"; result?: undefined; error: Error };

/** useReadContracts 결과에서 값만 꺼냄 (실패하면 undefined) */
const pick = <T,>(entry: ReadResult<T> | undefined): T | undefined =>
  entry?.status === "success" ? entry.result : undefined;

function App() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending: isConnecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const hasAddress = HAS_CONTRACT_ADDRESS;
  const isSepolia = chainId === SEPOLIA_CHAIN_ID;
  const contract = { address: CONTRACT_ADDRESS, abi: vibeMintAbi };

  // ---------- 1) 컨트랙트 상태 읽기 (한 번에 묶어서) ----------
  const user = address ?? zeroAddress;
  const { data: reads, refetch: refetchReads } = useReadContracts({
    contracts: [
      { ...contract, functionName: "totalMinted" },
      { ...contract, functionName: "maxSupply" },
      { ...contract, functionName: "MAX_SUPPLY" },
      { ...contract, functionName: "mintPrice" },
      { ...contract, functionName: "MINT_PRICE" },
      { ...contract, functionName: "MAX_PER_WALLET" },
      { ...contract, functionName: "paused" },
      { ...contract, functionName: "publicMintEnabled" },
      { ...contract, functionName: "mintedCount", args: [user] },
      { ...contract, functionName: "whitelist", args: [user] },
      { ...contract, functionName: "balanceOf", args: [user] },
    ],
    query: { enabled: hasAddress },
  });

  const totalMinted = pick(reads?.[0]);
  const maxSupply = pick(reads?.[1]) ?? pick(reads?.[2]);
  const price = pick(reads?.[3]) ?? pick(reads?.[4]) ?? FALLBACK_PRICE;
  const maxPerWallet = pick(reads?.[5]) ?? 3n;
  const paused = pick(reads?.[6]);
  const publicMintEnabled = pick(reads?.[7]);
  const walletMinted = pick(reads?.[8]);
  const isWhitelisted = pick(reads?.[9]);
  const myBalance = pick(reads?.[10]);

  const { data: ethBalance, refetch: refetchEth } = useBalance({
    address,
    query: { enabled: isConnected && isSepolia },
  });

  // ---------- 2) 내가 가진 tokenId 찾기 (ownerOf 0..totalMinted-1) ----------
  const total = totalMinted !== undefined ? Number(totalMinted) : 0;
  const { data: owners, refetch: refetchOwners } = useReadContracts({
    contracts: Array.from({ length: total }, (_, id) => ({
      ...contract,
      functionName: "ownerOf" as const,
      args: [BigInt(id)],
    })),
    query: { enabled: hasAddress && !!address && total > 0 && (myBalance ?? 0n) > 0n },
  });
  const myTokenIds = useMemo(() => {
    if (!owners || !address) return [];
    return owners
      .map((o, id) => (pick(o)?.toLowerCase() === address.toLowerCase() ? id : null))
      .filter((id): id is number => id !== null);
  }, [owners, address]);

  // ---------- 3) mint 미리 시뮬레이션 (MetaMask 띄우기 전에 실패 이유 확인) ----------
  const canTry = hasAddress && isConnected && isSepolia;
  const simPublic = useSimulateContract({
    ...contract,
    functionName: "mint",
    value: price,
    account: address,
    query: { enabled: canTry },
  });
  const simWhitelist = useSimulateContract({
    ...contract,
    functionName: "whitelistMint",
    value: price,
    account: address,
    query: { enabled: canTry && isWhitelisted === true },
  });

  // ---------- 4) mint 보내기 + 영수증 기다리기 ----------
  const { writeContract, data: hash, isPending, error: writeError, reset } = useWriteContract();
  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });

  const [selectedTokenId, setSelectedTokenId] = useState<number | null>(null);

  useEffect(() => {
    if (!receipt) return;
    if (receipt.status === "success") {
      const minted = parseEventLogs({ abi: vibeMintAbi, eventName: "Transfer", logs: receipt.logs })
        .find((log) => log.args.to?.toLowerCase() === address?.toLowerCase());
      if (minted) setSelectedTokenId(Number(minted.args.tokenId));
    }
    refetchReads();
    refetchOwners();
    refetchEth();
    simPublic.refetch();
    if (isWhitelisted) simWhitelist.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt]);

  const busy = isPending || isConfirming;
  const priceLabel = formatEther(price);

  const sendMint = (functionName: "mint" | "whitelistMint") => {
    reset();
    writeContract({
      ...contract,
      functionName,
      value: price,
      gas: 250_000n, // 일부 RPC의 "gas limit too high" 회피용 고정값
    });
  };

  const previewTokenId = selectedTokenId ?? myTokenIds.at(-1) ?? null;
  const errorText =
    explainError(writeError) ??
    (receipt?.status === "reverted" ? "트랜잭션이 체인에서 실패(revert)했어요. Etherscan에서 이유를 확인하세요." : null) ??
    explainError(connectError);

  return (
    <div className="card">
      <h1>
        VibeMint
        <span className="badge">Sepolia</span>
      </h1>
      <p>AI 바이브 코딩 NFT Mint (교육용 · Sepolia)</p>

      {!hasAddress && (
        <p className="error">
          .env에 VITE_CONTRACT_ADDRESS(Sepolia 배포 주소)를 설정하고 dev 서버를 다시 켜 주세요.
        </p>
      )}

      {!isConnected ? (
        <button
          disabled={isConnecting}
          onClick={() => connect({ connector: connectors[0] })}
        >
          {isConnecting ? "MetaMask 확인 중…" : "Connect Wallet"}
        </button>
      ) : (
        <>
          <p className="status">
            {address?.slice(0, 6)}…{address?.slice(-4)}
            {isSepolia && ethBalance && (
              <> · {Number(formatEther(ethBalance.value)).toFixed(4)} SepoliaETH</>
            )}
          </p>

          <div className="row">
            {!isSepolia && (
              <button
                className="outline"
                disabled={isSwitching}
                onClick={() => switchChain({ chainId: SEPOLIA_CHAIN_ID })}
              >
                {isSwitching ? "전환 중…" : "Sepolia로 전환"}
              </button>
            )}
            <button className="secondary" onClick={() => disconnect()}>
              Disconnect
            </button>
          </div>

          {hasAddress && isSepolia && (
            <>
              <div className="stats">
                <Stat label="발행 현황">
                  {totalMinted !== undefined ? total : "—"} / {maxSupply !== undefined ? Number(maxSupply) : "—"}
                </Stat>
                <Stat label="내 발행 수">
                  {walletMinted !== undefined ? Number(walletMinted) : "—"} / {Number(maxPerWallet)}
                </Stat>
                <Stat label="가격">{priceLabel} ETH</Stat>
                <Stat label="판매 상태">
                  {paused ? "일시정지" : publicMintEnabled === false ? "일반 판매 OFF" : publicMintEnabled ? "판매 중" : "—"}
                </Stat>
              </div>

              <div className="actions">
                <MintButton
                  label={`Mint (${priceLabel} ETH)`}
                  sim={simPublic}
                  busy={busy}
                  isPending={isPending}
                  onClick={() => sendMint("mint")}
                />
                {isWhitelisted && (
                  <MintButton
                    label={`Whitelist Mint (${priceLabel} ETH)`}
                    sim={simWhitelist}
                    busy={busy}
                    isPending={isPending}
                    onClick={() => sendMint("whitelistMint")}
                  />
                )}
              </div>

              {isConfirming && hash && (
                <p className="status">
                  블록에 담기는 중… (보통 10~30초){" "}
                  <a href={etherscan.tx(hash)} target="_blank" rel="noreferrer">
                    Etherscan에서 보기
                  </a>
                </p>
              )}
            </>
          )}
        </>
      )}

      {errorText && <p className="error">{errorText}</p>}
      {receipt?.status === "success" && hash && <TxHashLink hash={hash} />}

      {hasAddress && isConnected && isSepolia && myTokenIds.length > 0 && (
        <section className="hero-section">
          <h2>내 NFT ({myTokenIds.length}개)</h2>
          <div className="token-list">
            {myTokenIds.map((id) => (
              <button
                key={id}
                className={id === previewTokenId ? "chip chip--active" : "chip"}
                onClick={() => setSelectedTokenId(id)}
              >
                #{id}
              </button>
            ))}
          </div>
          {previewTokenId !== null && (
            <>
              <HeroCardPreview tokenId={previewTokenId} />
              <p className="status">
                <a href={etherscan.nft(CONTRACT_ADDRESS, previewTokenId)} target="_blank" rel="noreferrer">
                  Etherscan에서 #{previewTokenId} 보기
                </a>
              </p>
            </>
          )}
        </section>
      )}

      {hasAddress && (
        <p className="status footnote">
          컨트랙트{" "}
          <a href={etherscan.address(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
            {CONTRACT_ADDRESS.slice(0, 6)}…{CONTRACT_ADDRESS.slice(-4)}
          </a>{" "}
          · 테스트넷 교육용 — 메인넷 배포 전 전문 Audit 필수
        </p>
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="stat">
      {label}
      <strong>{children}</strong>
    </div>
  );
}

interface MintButtonProps {
  label: string;
  sim: { error: Error | null; isLoading: boolean };
  busy: boolean;
  isPending: boolean;
  onClick: () => void;
}

/** 시뮬레이션 결과에 따라 버튼을 막고, 막힌 이유를 바로 아래에 보여줌 */
function MintButton({ label, sim, busy, isPending, onClick }: MintButtonProps) {
  const blockedReason = sim.error ? explainError(sim.error) : null;
  return (
    <div>
      <button disabled={busy || sim.isLoading || !!blockedReason} onClick={onClick}>
        {isPending ? "MetaMask에서 확인을 눌러 주세요…" : busy ? "Minting…" : label}
      </button>
      {blockedReason && !busy && <p className="hint">지금은 발행할 수 없어요: {blockedReason}</p>}
    </div>
  );
}

export default App;
