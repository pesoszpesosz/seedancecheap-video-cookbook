import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { calculate, packs, clipTerms, planCreditPacks } from '../docs/cost.mjs';
import { readSharedBudget, sharedBudgetLink } from '../docs/share.mjs';

const retiredPack = { credits: 100, cents: 9900 };

test('five Studio top-ups match the visible rates and the USD calculator link', async () => {
  const page = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');
  assert.deepEqual(packs.map(p => [p.credits, p.cents]), [[1,250], [2,500], [5,1150], [10,2200], [20,4000]]);
  const select = page.match(/<select id="pack">(.+?)<\/select>/)[1];
  for (const [i, pack] of packs.entries()) {
    const label = pack.credits + ' credit' + (pack.credits === 1 ? '' : 's') + ' · $' + (pack.cents / 100).toFixed(2);
    assert.ok(select.includes('value="' + i + '"' + (i === 0 ? ' selected' : '') + '>' + label + '</option>'));
  }
  assert.ok(page.includes('https://seedancecheap.com/calculator?'));
  assert.doesNotMatch(page, /\$99\b|11\.25|100 credits/);
  const batch = { attempts:3, restored:0, seconds:12, duration:5, creditsPerClip:1 };
  const discounted = calculate({ ...packs.at(-1), ...batch });
  assert.equal(discounted.allocatedCents, 600);
  assert.equal(discounted.perSecondCents, 50);
  assert.equal(discounted.minimumCashCents, 4000);
  assert.equal(discounted.unusedCredits, 17);
  assert.equal(calculate({ ...packs.at(-1), ...batch, attempts:1, seconds:5, creditsPerClip:4.85/2.5 }).allocatedCents, 388);
});

const halfCredit = { credits:5, cents:1125, attempts:6, restored:1, seconds:18, duration:15, creditsPerClip:0.5 };

test('plans a mixed 21-credit batch from one 20-credit and one 1-credit top-up', () => {
  assert.deepEqual(planCreditPacks({ creditsPerRequest: 7, attempts: 3, balance: 0 }), {
    requiredCredits: 21, boughtCredits: 21, remainingCredits: 0, cashCents: 4250, counts: [1, 0, 0, 0, 1],
  });
});

test('buys a larger top-up only when cheaper than combining smaller ones', () => {
  assert.equal(planCreditPacks({ creditsPerRequest: 17, attempts: 1, balance: 0 }).cashCents, 3850);
  assert.deepEqual(planCreditPacks({ creditsPerRequest: 18, attempts: 1, balance: 0 }), {
    requiredCredits: 18, boughtCredits: 20, remainingCredits: 2, cashCents: 4000, counts: [0, 0, 0, 0, 1],
  });
});

test('uses precise fractional balances and combines equal-cost singles into fewer packs', () => {
  assert.deepEqual(planCreditPacks({ creditsPerRequest: 0.75, attempts: 3, balance: 0.25 }), {
    requiredCredits: 2.25, boughtCredits: 2, remainingCredits: 0, cashCents: 500, counts: [0, 1, 0, 0, 0],
  });
  assert.deepEqual(planCreditPacks({ creditsPerRequest: 0.1, attempts: 3, balance: 0.3 }), {
    requiredCredits: 0.3, boughtCredits: 0, remainingCredits: 0, cashCents: 0, counts: [0, 0, 0, 0, 0],
  });
});

test('rejects missing, over-precise and oversized quote inputs', () => {
  assert.throws(() => planCreditPacks({ creditsPerRequest: NaN, attempts: 1, balance: 0 }), /positive quote/);
  assert.throws(() => planCreditPacks({ creditsPerRequest: 0.25000001, attempts: 1, balance: 0 }), /six decimal places/);
  assert.throws(() => planCreditPacks({ creditsPerRequest: 1, attempts: 1.5, balance: 0 }), /planned requests/);
  assert.throws(() => planCreditPacks({ creditsPerRequest: 1, attempts: 1, balance: -1 }), /existing balance/);
  assert.throws(() => planCreditPacks({ creditsPerRequest: 100, attempts: 101, balance: 0 }), /batch totaling/);
});

test('earlier Studio 2 format snapshots retain their original rates and shared budgets', () => {
  const batch = { ...clipTerms['seedance-2.5-15s-720p'], attempts:3, restored:0, seconds:15 };
  const starter = calculate({ ...packs[0], ...batch });
  assert.equal(starter.allocatedCents, 750);
  assert.equal(starter.minimumCashCents, 750);
  const bulk = calculate({ ...retiredPack, ...batch });
  assert.equal(bulk.allocatedCents, 297);
  assert.equal(bulk.minimumCashCents, 9900);
  assert.equal(bulk.unusedCredits, 97);
  const longClip = calculate({ ...packs[0], ...clipTerms['seedance-2.5'], attempts:1, restored:0, seconds:30 });
  assert.equal(longClip.allocatedCents, 125);
  assert.equal(longClip.minimumCashCents, 250);
  assert.equal(longClip.unusedCredits, 0.5);
  const historical = readSharedBudget('#budget=2&credits=5&cents=1125&attempts=6&restored=2&seconds=18&duration=30&creditsPerClip=1');
  assert.equal(calculate(historical).allocatedCents, 900);
});

test('archived 720p requests keep pack allocation, rejected takes and whole-pack cash separate', () => {
  const terms = clipTerms['seedance-2.5-720p-15s-nov4'];
  const one = calculate({ ...retiredPack, ...terms, attempts:1, restored:0, seconds:15 });
  assert.equal(one.allocatedCents, 49.5);
  assert.equal(one.minimumCashCents, 9900);
  assert.equal(one.unusedCredits, 99.5);
  const three = calculate({ ...retiredPack, ...terms, attempts:3, restored:0, seconds:15 });
  assert.equal(three.allocatedCents, 148.5);
  assert.equal(three.unusedCredits, 98.5);
  const starter = calculate({ ...packs[0], ...terms, attempts:2, restored:0, seconds:15 });
  assert.equal(starter.allocatedCents, 250);
  assert.equal(starter.minimumCashCents, 250);
  assert.equal(starter.unusedCredits, 0);
  const restored = calculate({ ...retiredPack, ...terms, attempts:3, restored:0.5, seconds:15 });
  assert.equal(restored.allocatedCents, 99);
  assert.equal(restored.netAttempts, 2);
  const short = calculate({ ...retiredPack, ...clipTerms['seedance-2.5-720p-5s-nov4'], attempts:1, restored:0, seconds:5 });
  assert.equal(short.allocatedCents, 24.75);
});

test('quarter-credit shared budgets preserve restored attempts and distinguish the $99 pack from usage', () => {
  const budget = { ...retiredPack, ...clipTerms['veo31-text-8s-720'], attempts:4, restored:0.25, seconds:8 };
  const shared = readSharedBudget(new URL(sharedBudgetLink('https://example.com/', budget)).hash);
  assert.deepEqual(shared, budget);
  const result = calculate(shared);
  assert.equal(result.netAttempts, 3);
  assert.equal(result.netCredits, 0.75);
  assert.equal(result.generatedSeconds, 24);
  assert.equal(result.allocatedCents, 74.25);
  assert.equal(result.minimumCashCents, 9900);
  assert.equal(result.unusedCredits, 99.25);
  assert.throws(() => calculate({ ...budget, restored:0.1 }));
});

test('half-credit attempts separate net usage, generated seconds and whole-pack cash', () => {
  const result = calculate(halfCredit);
  assert.equal(result.netCredits, 2);
  assert.equal(result.netAttempts, 4);
  assert.equal(result.generatedSeconds, 60);
  assert.equal(result.allocatedCents, 450);
  assert.equal(result.perSecondCents, 25);
  assert.equal(result.minimumCashCents, 1125);
  assert.equal(result.unusedCredits, 3);
  assert.equal(result.approvedShare, 0.3);
});

test('one half-credit attempt leaves fractional balance and never invents approved footage', () => {
  const result = calculate({...halfCredit, credits:1, cents:250, attempts:1, restored:0, seconds:15});
  assert.equal(result.netCredits, 0.5);
  assert.equal(result.allocatedCents, 125);
  assert.equal(result.minimumCashCents, 250);
  assert.equal(result.unusedCredits, 0.5);
  assert.throws(() => calculate({...halfCredit, seconds:60.01}));
  assert.throws(() => calculate({...halfCredit, restored:0.25}));
  assert.throws(() => calculate({...halfCredit, restored:3.5}));
  for (const creditsPerClip of [0, -1, Infinity, NaN]) assert.throws(() => calculate({...halfCredit, creditsPerClip}));
});

test('all confirmed charges restored means zero usage, zero approved seconds and no effective cost', () => {
  const result = calculate({...halfCredit, restored:3, seconds:0});
  assert.equal(result.netCredits, 0);
  assert.equal(result.minimumCashCents, 0);
  assert.equal(result.perSecondCents, null);
  assert.throws(() => calculate({...halfCredit, restored:3, seconds:1}));
});

test('new links preserve half-credit terms and reject missing or conflicting rate fields', () => {
  const hash = new URL(sharedBudgetLink('https://example.com/', halfCredit)).hash;
  assert.deepEqual(readSharedBudget(hash), halfCredit);
  for (const broken of [hash.replace('&creditsPerClip=0.5',''), hash+'&creditsPerClip=1', hash.replace('budget=2','budget=3'), hash.replace('budget=2','budget=1')]) {
    assert.throws(() => readSharedBudget(broken));
  }
});

test('legacy custom 15-second links still charge one credit, not the new model rate', () => {
  const legacy = readSharedBudget('#budget=1&credits=5&cents=1125&attempts=6&restored=2&seconds=18&duration=15');
  assert.equal(legacy.creditsPerClip, undefined);
  assert.equal(calculate(legacy).allocatedCents, 900);
  assert.equal(calculate(legacy).generatedSeconds, 60);
});
