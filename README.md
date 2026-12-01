# Yield Snapshot — Top 10 Conservative Stablecoin Pools

![Yield Snapshot logo](logo.png)

**The 10 safest stablecoin yields right now — in one page.** Live APY, 30-day mean, TVL, and a plain-language reason each pool qualifies. Free, one command, no wallet needed.

## Get it free on Agensi

**→ [Yield Snapshot — Top 10 Conservative Stablecoin Pools (free on Agensi)](https://www.agensi.io/r/MASBOY?to=/skills/yield-snapshot-top-10-conservative-stablecoin-pools)**

Links to Agensi on this page are affiliate links — if you join through them, I earn a commission on purchases for 6 months at no extra cost to you.


Install it in your agent and ask for today's top 10 conservative stablecoin pools. This repo contains the full free skill package — `skills/yield-snapshot/SKILL.md`, the zero-dependency script, and a real example run.

## What it does

One command fetches every yield pool DefiLlama tracks, keeps the stablecoin pools with at least $1M TVL, scores each one with documented risk points (reward-token dependence, APY versus its own 30-day mean, TVL depth, tracked age, impermanent-loss risk, multi-asset exposure, very high APY), and prints the top 10 pools that pass the conservative screen — ranked by APY, each with protocol, chain, asset, live APY, 30-day mean APY, TVL, a DefiLlama pool link, and a one-line note explaining why it earned its tier.

## Real run — 1 Dec 2026

Scanned **15,900 pools**; 730 stablecoin pools passed the base filter; **130 qualified as conservative**. Top 3:

| # | Protocol | Chain | Asset | APY | 30d mean | TVL |
|---|---|---|---|---:|---:|---:|
| 1 | apyx-protocol | Ethereum | APXUSD | 13.89% | 13.47% | $126.5M |
| 2 | accountable | Monad | USDC | 9.50% | 10.55% | $50.0M |
| 3 | zerobase-cedefi | Ethereum | USDT | 9.00% | 9.00% | $14.1M |

The interesting part is what the conservative filter removes: the highest raw APY in the scan was **112.91%** — a pool whose current rate sits far above its own 30-day mean, exactly the pattern that collapses after you deposit. A top-10 list sorted by raw APY would have put that trap first. Full table: [`skills/yield-snapshot/examples/example-snapshot.md`](skills/yield-snapshot/examples/example-snapshot.md).

## Quick start

Requires Node.js 22 or newer. Zero dependencies, no API key.

```sh
node skills/yield-snapshot/scripts/run.mjs
```

Prints the markdown table and writes `skills/yield-snapshot/scripts/out/snapshot.json` with the same rows plus run metadata. Options: `--out <dir>`, `--input <pools.json>` to re-run against a saved API response. If the fetch fails, the script says so and exits without writing anything — it never invents or reuses stale numbers.

## The conservative screen

- Reward APY ≥ 50% of total APY: +2; ≥ 25%: +1
- APY > 2× its 30-day mean: +2; > 1.5×: +1; no 30-day mean: +1
- TVL < $10M: +2; < $50M: +1
- Tracked fewer than 90 days: +2; fewer than 180: +1
- Impermanent-loss risk: +2; multi-asset exposure: +1
- APY above 15%: +2; above 10%: +1

Pools scoring 0–1 points are conservative. Same rules for every pool — no protocol is special-cased.

## Honest limits

- This is a snapshot of 10 pools in one tier. It does not show balanced or aggressive pools, full risk-flag detail, or enter/exit guidance.
- APY is a moving rate, not a fixed return. The 30-day mean shows where a rate has been, not where it will go.
- "Conservative" means few warning flags under the rules above — not a safety rating. Every pool carries smart-contract risk and stablecoin depeg risk.
- A suspiciously flat APY (current APY exactly equal to its 30-day mean) usually means a fixed or managed rate; read how the rate is set before trusting it.
- Pools DefiLlama does not track cannot appear. Not financial advice; confirm lockups, queues and fees on the pool page before depositing.

## Want the full board?

This free snapshot shows only the top 10 conservative pools. **[Stablecoin Yield Scout ($9.99 on Agensi)](https://www.agensi.io/r/MASBOY?to=/skills/stablecoin-yield-scout-apy-ranker-with-risk-flags)** ranks every qualifying pool — 730 pools across conservative, balanced and aggressive tiers — with complete risk flags, enter/exit notes, a `board.json` your agent can quote from, and an offline HTML dashboard. Also available with Airdrop Radar in the [DeFi Radar + Yield Scout Bundle ($15)](https://www.agensi.io/r/MASBOY?to=/bundles/defi-radar-yield-scout-bundle).

## Files

- `SKILL.md` — agent instructions, scoring rules, no-shell fallback path
- `scripts/run.mjs` — the one command above
- `skills/yield-snapshot/examples/example-snapshot.md` — output from the real 1 Dec 2026 run

## License

MIT — see [LICENSE](LICENSE).
