#!/usr/bin/env node
/**
 * Yield Snapshot — free top-10 conservative stablecoin pools.
 *
 * Fetches DefiLlama's public yields API, keeps stablecoin pools with at
 * least $1M TVL, scores them with simplified conservative-tier risk
 * points (reward dependence, APY vs its 30-day mean, TVL depth,
 * tracked age, impermanent-loss risk, multi-asset exposure, very high
 * APY), then prints the 10 highest-APY pools that score 0-1 points.
 *
 * Node 22+, zero dependencies:
 *   node scripts/run.mjs [--out <dir>] [--input <pools.json>]
 *
 * Writes snapshot.json under <out> (default ./out next to this file).
 * If the fetch fails the script says so and exits; it never invents data.
 */

import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const API = 'https://yields.llama.fi/pools';
const POOL_URL = 'https://defillama.com/yields/pool/';
const SCOUT_URL = 'https://www.agensi.io/skills/stablecoin-yield-scout-live-apy-ranker-with-risk-tiers';
const BUNDLE_URL = 'https://www.agensi.io/bundles/defi-radar-yield-scout-bundle';

function arg(name, fallback) {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const round = (v, d = 2) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
const clean = (s) => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

function assess(p) {
  const apy = p.apy;
  const rewardShare = p.apyReward !== null && apy > 0 ? p.apyReward / apy : 0;
  const stabilityRatio = p.apyMean30d !== null && p.apyMean30d > 0 ? apy / p.apyMean30d : null;
  const ageDays = p.count ?? 0;

  let points = 0;
  const flags = [];

  if (rewardShare >= 0.5) { points += 2; flags.push('reward-heavy'); }
  else if (rewardShare >= 0.25) { points += 1; flags.push('partly rewards'); }

  if (stabilityRatio === null) { points += 1; flags.push('no 30d mean'); }
  else if (stabilityRatio > 2) { points += 2; flags.push('spiking vs 30d mean'); }
  else if (stabilityRatio > 1.5) { points += 1; flags.push('above 30d mean'); }
  else if (stabilityRatio < 0.6) { flags.push('below 30d mean'); }

  if (p.tvlUsd < 10_000_000) { points += 2; flags.push('thin TVL'); }
  else if (p.tvlUsd < 50_000_000) { points += 1; }

  if (ageDays < 90) { points += 2; flags.push('young pool'); }
  else if (ageDays < 180) { points += 1; }

  if (p.ilRisk === 'yes') { points += 2; flags.push('IL risk'); }
  if (p.exposure === 'multi') { points += 1; flags.push('multi-asset'); }

  if (apy > 15) { points += 2; flags.push('very high APY'); }
  else if (apy > 10) { points += 1; }

  return { rewardShare, stabilityRatio, ageDays, riskPoints: points, flags };
}

function whyThisTier(p, a) {
  const parts = [];
  if (p.tvlUsd >= 100_000_000) parts.push('deep TVL');
  else if (p.tvlUsd >= 50_000_000) parts.push('solid TVL');
  else parts.push('adequate TVL');
  parts.push(`tracked ${a.ageDays}d`);
  if (a.stabilityRatio === null) parts.push('no 30d mean yet');
  else if (a.stabilityRatio < 0.9) parts.push('APY below its 30d mean');
  else if (a.stabilityRatio <= 1.1) parts.push('APY in line with its 30d mean');
  else parts.push('APY modestly above its 30d mean');
  if (a.rewardShare === 0) parts.push('no reward-token dependence');
  else if (a.rewardShare < 0.25) parts.push('mostly base yield');
  return parts.join(', ');
}

async function loadPools(inputFile) {
  if (inputFile) {
    const raw = JSON.parse(readFileSync(resolve(inputFile), 'utf8'));
    const data = Array.isArray(raw) ? raw : raw.data;
    if (!Array.isArray(data)) throw new Error(`${inputFile} does not contain a pool list`);
    return { data, source: `saved response ${inputFile}` };
  }
  let res;
  try {
    res = await fetch(API, {
      headers: { 'user-agent': 'yield-snapshot/1.0' },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new Error(`cannot reach ${API}: ${err.message}`);
  }
  if (!res.ok) throw new Error(`${API} answered HTTP ${res.status}`);
  const raw = await res.json();
  if (!Array.isArray(raw?.data)) throw new Error(`${API} did not return a pool list`);
  return { data: raw.data, source: `DefiLlama ${API}` };
}

const fmtUsd = (v) =>
  v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v).toLocaleString('en-US')}`;
const fmtPct = (v) => (v === null ? '—' : `${v.toFixed(2)}%`);

async function main() {
  const outDir = resolve(here, arg('out', 'out'));
  const generatedAt = new Date().toISOString();

  let loaded;
  try {
    loaded = await loadPools(arg('input', ''));
  } catch (err) {
    process.stderr.write(`yield snapshot: ${err.message}\n`);
    process.stderr.write('yield snapshot: no snapshot written — this script never invents data.\n');
    process.exit(1);
  }
  const { data, source } = loaded;

  const eligible = data.filter(
    (p) =>
      p.stablecoin === true &&
      num(p.tvlUsd) !== null && p.tvlUsd >= 1_000_000 &&
      num(p.apy) !== null && p.apy >= 0.1 &&
      p.outlier !== true &&
      typeof p.chain === 'string' && typeof p.project === 'string' &&
      typeof p.symbol === 'string' && typeof p.pool === 'string',
  );

  const scored = eligible.map((p) => {
    const pool = {
      chain: p.chain,
      project: p.project,
      symbol: p.symbol,
      pool: p.pool,
      tvlUsd: p.tvlUsd,
      apy: p.apy,
      apyBase: num(p.apyBase),
      apyReward: num(p.apyReward),
      apyMean30d: num(p.apyMean30d),
      ilRisk: typeof p.ilRisk === 'string' ? p.ilRisk : 'no',
      exposure: typeof p.exposure === 'string' ? p.exposure : 'single',
      count: num(p.count) ?? 0,
    };
    const a = assess(pool);
    return {
      ...pool,
      apy: round(pool.apy, 4),
      apyBase: round(pool.apyBase, 4),
      apyReward: round(pool.apyReward, 4),
      apyMean30d: round(pool.apyMean30d, 4),
      rewardShare: round(a.rewardShare, 3),
      stabilityRatio: round(a.stabilityRatio),
      ageDays: a.ageDays,
      riskPoints: a.riskPoints,
      flags: a.flags,
      why: whyThisTier(pool, a),
      url: POOL_URL + pool.pool,
    };
  });

  const conservative = scored
    .filter((r) => r.riskPoints <= 1)
    .sort((x, y) => y.apy - x.apy);
  const top10 = conservative.slice(0, 10).map((r, i) => ({ rank: i + 1, ...r }));

  const meta = {
    generatedAt,
    source,
    poolsScanned: data.length,
    eligibleStablecoinPools: eligible.length,
    conservativePools: conservative.length,
    shown: top10.length,
    criteria: 'stablecoin, TVL >= $1M, APY >= 0.1%, not an outlier; conservative = 0-1 risk points',
  };

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'snapshot.json'), `${JSON.stringify({ meta, pools: top10 }, null, 2)}\n`);

  const lines = [];
  lines.push('# Yield Snapshot — Top 10 Conservative Stablecoin Pools');
  lines.push('');
  lines.push(`Run: ${generatedAt} · Source: ${source} · Scanned ${meta.poolsScanned.toLocaleString('en-US')} pools; ${meta.eligibleStablecoinPools} stablecoin pools passed the base filter; ${meta.conservativePools} qualified as conservative.`);
  lines.push('');
  lines.push('| # | Protocol | Chain | Asset | APY | 30d mean APY | TVL | Why this tier |');
  lines.push('|---|---|---|---|---:|---:|---:|---|');
  for (const r of top10) {
    lines.push(
      `| ${r.rank} | [${clean(r.project)}](${r.url}) | ${clean(r.chain)} | ${clean(r.symbol)} | ${fmtPct(r.apy)} | ${fmtPct(r.apyMean30d)} | ${fmtUsd(r.tvlUsd)} | ${clean(r.why)} |`,
    );
  }
  lines.push('');
  lines.push('APY is a moving rate, not a fixed return, and "conservative" means few warning flags under the stated rules — not a safety rating. Confirm lockups, queues and fees on the pool page before depositing.');
  lines.push('');
  lines.push(`Want the full board? This free snapshot shows only the top 10 conservative pools. **Stablecoin Yield Scout** ranks every qualifying pool across conservative, balanced and aggressive tiers, with complete risk flags and enter/exit notes: ${SCOUT_URL} — also available with Token Launch Radar in the DeFi Radar + Yield Scout Bundle: ${BUNDLE_URL}`);
  lines.push('');

  process.stdout.write(lines.join('\n'));
  process.stderr.write(`yield snapshot: wrote ${join(outDir, 'snapshot.json')}\n`);
}

main();
