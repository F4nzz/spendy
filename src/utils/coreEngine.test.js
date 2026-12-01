import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAntiBoncosStreak,
  calculateBudgetSummary,
  calculateCategoryProgress,
  calculateCycleHistory,
  calculateSplitBill,
  calculateTimeCost,
  calculateWalletBalances,
  getRemainingDaysInCycle,
  simulateImpulsePurchase,
} from './budgetEngine.js';
import { hashPin } from './pinLock.js';
import { parseTransactionInput } from './smartParser.js';

test('smartParser handles k, rb, ribu, jt, +income, and walletHint', () => {
  assert.deepEqual(parseTransactionInput('Kopi susu 22rb qris'), {
    rawText: 'Kopi susu 22rb qris',
    title: 'Kopi susu qris',
    amount: 22000,
    category: 'Makan & Minum',
    type: 'expense',
    walletHint: 'E-Wallet',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('15rb parkir cash'), {
    rawText: '15rb parkir cash',
    title: 'parkir cash',
    amount: 15000,
    category: 'Transportasi',
    type: 'expense',
    walletHint: 'Tunai',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('+500rb bonus bca'), {
    rawText: '+500rb bonus bca',
    title: 'bonus bca',
    amount: 500000,
    category: 'Pemasukan',
    type: 'income',
    walletHint: 'Bank',
    isValid: true,
  });

  assert.equal(parseTransactionInput('Cuma teks tanpa nominal').isValid, false);
});

test('getRemainingDaysInCycle counts days inclusively until next resetDate', () => {
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 24)), 1);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 1)), 24);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 10, 25)), 30);
});

test('calculateBudgetSummary ignores transfers and computes +income', () => {
  const settings = {
    cycleBudget: 3_000_000,
    fixedBills: 1_000_000,
    savingsTarget: 500_000,
    resetDate: 25,
    cycleStartDate: '2026-11-25',
    hourlyRate: 25_000,
  };
  const now = new Date(2026, 11, 15, 10, 0, 0);

  const summary = calculateBudgetSummary(
    settings,
    [
      { amount: 500_000, type: 'income', createdAt: '2026-12-15T07:00:00' },
      { amount: 200_000, type: 'transfer', walletId: 2, targetWalletId: 3, createdAt: '2026-12-15T07:30:00' },
      { amount: 50_000, type: 'expense', createdAt: '2026-12-15T08:00:00' },
    ],
    now,
  );
  assert.equal(summary.todayInitialLimit, 200_000);
  assert.equal(summary.todayRemaining, 150_000);
  assert.equal(summary.totalSpent, 50_000);

  const realWalletSummary = calculateBudgetSummary(
    { ...settings, useWalletAsBudget: true },
    [{ amount: 20_000, type: 'expense', createdAt: '2026-12-15T08:00:00' }],
    now,
    80_000,
  );
  assert.equal(realWalletSummary.todayInitialLimit, 10_000);
  assert.equal(realWalletSummary.todayRemaining, -10_000);
  assert.equal(realWalletSummary.totalRemaining, 80_000);
});

test('calculateWalletBalances tracks expense, income, and transfers', () => {
  const wallets = [
    { id: 1, name: 'Tunai', initialBalance: 200_000 },
    { id: 2, name: 'Bank', initialBalance: 1_000_000 },
    { id: 3, name: 'E-Wallet', initialBalance: 100_000 },
  ];
  const txs = [
    { type: 'transfer', walletId: 2, targetWalletId: 3, amount: 250_000 },
    { type: 'expense', walletId: 3, amount: 22_000 },
    { type: 'income', walletId: 1, amount: 50_000 },
  ];
  const result = calculateWalletBalances(wallets, txs);
  assert.equal(result[0].balance, 250_000);
  assert.equal(result[1].balance, 750_000);
  assert.equal(result[2].balance, 328_000);
});

test('simulateImpulsePurchase calculates new daily limit and verdict', () => {
  const settings = {
    cycleBudget: 3_000_000,
    fixedBills: 1_000_000,
    savingsTarget: 500_000,
    resetDate: 25,
    cycleStartDate: '2026-11-25',
    hourlyRate: 25_000,
  };
  const now = new Date(2026, 11, 15, 10, 0, 0);
  const sim = simulateImpulsePurchase(settings, [], 500_000, now);
  assert.equal(sim.verdict, 'warning');
  assert.equal(sim.newDailyLimit, 100_000);
  assert.equal(sim.timeCost?.formatted, '20,0 jam');
});

test('calculateAntiBoncosStreak counts consecutive safe days', () => {
  const settings = {
    cycleBudget: 3_000_000,
    fixedBills: 1_000_000,
    savingsTarget: 500_000,
    resetDate: 25,
    cycleStartDate: '2026-11-25',
  };
  const now = new Date(2026, 10, 27, 12, 0, 0);
  assert.equal(calculateAntiBoncosStreak(settings, [], now), 3);
});

test('calculateTimeCost formats minutes and hours', () => {
  assert.equal(calculateTimeCost(12_500, 25_000)?.formatted, '30 menit');
  assert.equal(calculateTimeCost(35_000, 25_000)?.formatted, '1,4 jam');
  assert.equal(calculateTimeCost(25_000, 0), null);
});

test('calculateCategoryProgress, calculateSplitBill, calculateCycleHistory, and hashPin', async () => {
  const caps = calculateCategoryProgress(
    { 'Makan & Minum': 300_000, Transportasi: 200_000 },
    [
      { category: 'Makan & Minum', amount: 350_000, type: 'expense' },
      { category: 'Transportasi', amount: 100_000, type: 'expense' },
    ],
  );
  assert.equal(caps[0].isOver, true);
  assert.equal(caps[1].pct, 50);

  const split = calculateSplitBill(100_000, 10, 4);
  assert.equal(split.totalWithTax, 110_000);
  assert.equal(split.perPerson, 27_500);

  const history = calculateCycleHistory([
    { amount: 20_000, type: 'expense', createdAt: '2026-12-01T10:00:00' },
    { amount: 50_000, type: 'expense', createdAt: '2026-11-20T10:00:00' },
  ]);
  assert.equal(history.length, 2);
  assert.equal(history[0].monthKey, '2026-12');

  const h1 = await hashPin('1234');
  const h2 = await hashPin('1234');
  assert.equal(h1, h2);
  assert.notEqual(h1, '1234');
});
