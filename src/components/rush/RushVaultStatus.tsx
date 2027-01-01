"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleAlert, Landmark, RefreshCw, Undo2, Wallet } from "lucide-react";
import { stroopsToXlm, type VaultCampaignView } from "@bountixx/rush-sdk";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { connectFreighter, signOnTestnet } from "@/lib/freighter";
import { rushVaultTestnetId, rushVaultTestnetUrl } from "@/lib/rushConfig";

type VaultResponse = { vault: VaultCampaignView; payoutsOn: boolean; attested: boolean; settlementTx: string | null };
type Busy = "fund" | "refund" | "settle" | null;

const LABELS: Record<VaultCampaignView["status"], { title: string; detail: string; tone: string }> = {
  unfunded: { title: "Not funded", detail: "No sponsor has funded this campaign in the Testnet vault. No reward is promised.", tone: "text-haze-2" },
  funded: { title: "Funded", detail: "A sponsor has locked this prize in the Testnet vault. It pays out only after a verifier-signed result.", tone: "text-success" },
  settled: { title: "Paid", detail: "The Testnet vault paid the attested winner.", tone: "text-success" },
  refunded: { title: "Refunded", detail: "The deadline passed without settlement and the sponsor recovered the prize.", tone: "text-coin-gold" },
};

const PAYOUT_MESSAGES: Record<string, string> = {
  unfunded: "The result is recorded, but no sponsor has locked the prize yet.",
  refunded: "The sponsor already took this prize back.",
  expired: "The time to pay this prize has passed. The sponsor can take it back.",
};

function short(value: string): string {
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

function transactionUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

async function readJson<T>(response: Response, fallback: string): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? fallback);
  return body;
}

/** Live vault state from Stellar Testnet, with the sponsor's fund and refund steps and a payout retry. */
export function RushVaultStatus({ slug, endsAt }: { slug: string; endsAt: string }) {
  const { toast } = useToast();
  const [data, setData] = useState<VaultResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const base = `/api/rushes/${encodeURIComponent(slug)}`;

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${base}/vault`, { cache: "no-store" });
      setData(await readJson<VaultResponse>(response, "The Testnet vault could not be read."));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The Testnet vault could not be read.");
    }
    setEnded(Date.now() >= Date.parse(endsAt));
  }, [base, endsAt]);

  useEffect(() => {
    // The first read is an external sync with Stellar, not derived state.
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function moveMoney(action: "fund" | "refund") {
    setBusy(action);
    try {
      const address = await connectFreighter();
      const prepared = await fetchWithAuth(`${base}/vault/prepare`, { method: "POST", body: JSON.stringify({ action, address }) });
      const { xdr } = await readJson<{ xdr: string }>(prepared, "The transaction could not be prepared.");
      const signedXdr = await signOnTestnet(xdr, address);
      const submitted = await fetchWithAuth(`${base}/vault/submit`, { method: "POST", body: JSON.stringify({ signedXdr }) });
      const { transactionHash } = await readJson<{ transactionHash: string }>(submitted, "The transaction could not be sent.");
      setLastTx(transactionHash);
      toast({ type: "success", title: action === "fund" ? "Prize locked" : "Prize returned", message: "Stellar Testnet confirmed the transaction." });
      await load();
    } catch (err) {
      toast({ type: "error", title: action === "fund" ? "Prize not locked" : "Prize not returned", message: err instanceof Error ? err.message : "Please try again." });
    } finally {
      setBusy(null);
    }
  }

  async function retryPayout() {
    setBusy("settle");
    try {
      const response = await fetchWithAuth(`${base}/settle`, { method: "POST" });
      const { payout } = await readJson<{ payout: { status: string; transactionHash?: string; message?: string } }>(response, "The payout could not be retried.");
      if (payout.status === "settled") {
        if (payout.transactionHash) setLastTx(payout.transactionHash);
        toast({ type: "success", title: "Winner paid", message: "Stellar Testnet confirmed the payout." });
        await load();
      } else {
        toast({ type: "info", title: "Not paid yet", message: payout.message ?? PAYOUT_MESSAGES[payout.status] ?? "Please try again later." });
      }
    } catch (err) {
      toast({ type: "error", title: "Not paid yet", message: err instanceof Error ? err.message : "Please try again." });
    } finally {
      setBusy(null);
    }
  }

  const vault = data?.vault ?? null;
  const label = vault ? LABELS[vault.status] : null;
  const onChain = vault !== null && vault.status !== "unfunded";
  const problems = onChain ? [
    vault.manifestMatches === false ? "The rules hash on Stellar does not match these published rules." : null,
    vault.tokenIsNativeXlm === false ? "The locked token is not real Testnet XLM." : null,
    vault.amountMatches === false ? "The locked amount is not the published prize." : null,
  ].filter((problem): problem is string => problem !== null) : [];
  const transaction = lastTx ?? data?.settlementTx ?? null;

  return <div className="rounded-2xl border border-success/25 bg-success/5 p-5">
    <div className="flex items-center gap-2"><Landmark size={16} className="text-success" /><p className="font-mono text-[10px] uppercase tracking-[0.15em] text-success">Testnet vault</p></div>
    {!vault && !error ? <div className="mt-3 h-10 animate-pulse rounded bg-[var(--surface-hover)]" /> : null}
    {error ? <p className="mt-3 flex gap-2 font-body text-xs leading-relaxed text-haze-3"><CircleAlert size={14} className="mt-0.5 shrink-0" />{error}</p> : null}
    {vault && label ? <>
      <p className={`mt-3 font-display text-xl ${label.tone}`}>{label.title}</p>
      <p className="mt-2 font-body text-xs leading-relaxed text-haze-3">{label.detail}</p>
      {vault.amountStroops ? <p className="mt-3 font-mono text-xs text-haze-2">{stroopsToXlm(vault.amountStroops)} {vault.tokenIsNativeXlm === false ? "units" : "XLM"}{vault.sponsor ? ` from ${short(vault.sponsor)}` : ""}</p> : null}
      {problems.map((problem) => <p key={problem} role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 p-2 font-body text-xs text-danger">{problem}</p>)}
      {onChain && problems.length === 0 ? <p className="mt-3 font-body text-xs text-success">The rules, token and amount on Stellar match this page.</p> : null}

      {vault.status === "unfunded" && data && !data.payoutsOn ? <p className="mt-4 rounded-lg border border-[var(--border-1)] bg-[var(--surface-inset)] p-3 font-body text-xs leading-relaxed text-haze-2">Test prizes are not available on this site yet. Everyone can still play, and the results still count.</p> : null}
      {vault.status === "unfunded" && data?.payoutsOn && !ended ? <div className="mt-4 space-y-2">
        <Button size="sm" variant="secondary" fullWidth loading={busy === "fund"} disabled={busy !== null} onClick={() => void moveMoney("fund")}><Wallet size={15} /> Lock the prize</Button>
        <p className="font-body text-[11px] leading-relaxed text-haze-3">For sponsors. Uses free test XLM and your own Freighter wallet, which shows you the transaction before you sign. The prize stays locked until seven days after the Rush ends.</p>
      </div> : null}
      {vault.status === "funded" && (ended || data?.attested) ? <div className="mt-4 space-y-2">
        <Button size="sm" variant="secondary" fullWidth loading={busy === "settle"} disabled={busy !== null} onClick={() => void retryPayout()}><RefreshCw size={15} /> Pay the winner now</Button>
        <Button size="sm" variant="ghost" fullWidth loading={busy === "refund"} disabled={busy !== null} onClick={() => void moveMoney("refund")}><Undo2 size={15} /> Sponsor refund</Button>
        <p className="font-body text-[11px] leading-relaxed text-haze-3">Winners are paid automatically. Use the first button only if that has not happened. A sponsor can refund seven days after the end date.</p>
      </div> : null}
      {transaction ? <a href={transactionUrl(transaction)} target="_blank" rel="noreferrer" className="mt-4 block font-mono text-[11px] text-success transition hover:text-haze">View transaction {short(transaction)} ↗</a> : null}
      <p className="mt-3 break-all font-mono text-[10px] leading-relaxed text-haze-3">Vault campaign key {short(vault.vaultCampaignId)}</p>
    </> : null}
    <a href={rushVaultTestnetUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block break-all font-mono text-[10px] text-success transition hover:text-haze">{short(rushVaultTestnetId)} ↗</a>
  </div>;
}
