import { describe, expect, it } from 'vitest';
import {
  computeDashboardSummary,
  computeHostelAnalytics,
  exportTransactionsToCSV,
  generateSmartInsights,
  getMonthKey,
} from '../lib/analytics';
import { LocalSandboxBackend } from '../services/backend';

describe('CAMPUSCASH End-to-End Backend QA Suite', () => {
  it('verifies registration, logout/login persistence, mess item separation, price snapshots, snacks, income transfers, budgets, CSV, and data isolation', async () => {
    const api = new LocalSandboxBackend();
    const monthKey = getMonthKey();

    // 1. Register Student A
    const { profile: studentA } = await api.register({
      full_name: 'Arnab Chatterjee',
      email: 'arnab@hithaldia.ac.in',
      password: 'password123',
      student_id_roll: '23/CSE/042',
      department: 'Computer Science & Engineering (CSE)',
      academic_year: '2nd Year',
      current_semester: 3,
      hostel_info: 'Block B Room 204',
      monthly_pocket_money_paise: 500000, // ₹5,000
    });

    let ws = await api.loadWorkspace(studentA.id);
    expect(ws.transactions).toHaveLength(0); // No placeholder production transactions!

    // 2. Verify exact Mess Menu items & updated HIT prices
    const vegThali = ws.foodItems.find((f) => f.slug === 'veg_thali');
    const eggThali = ws.foodItems.find((f) => f.slug === 'egg_thali');
    const normalFish = ws.foodItems.find((f) => f.slug === 'normal_fish_thali');
    const specialFish = ws.foodItems.find((f) => f.slug === 'special_fish_thali');
    const chicken70 = ws.foodItems.find((f) => f.slug === 'chicken_thali_70');
    const chicken90 = ws.foodItems.find((f) => f.slug === 'chicken_thali_90');
    const biryani = ws.foodItems.find((f) => f.slug === 'biryani');
    const friedRice = ws.foodItems.find((f) => f.slug === 'fried_rice');

    expect(vegThali?.current_price_paise).toBe(3500);
    expect(eggThali?.current_price_paise).toBe(4000);
    expect(normalFish?.current_price_paise).toBe(5000);
    expect(specialFish?.current_price_paise).toBe(7500);
    expect(normalFish?.id).not.toBe(specialFish?.id);
    expect(chicken70?.current_price_paise).toBe(7000);
    expect(chicken90?.current_price_paise).toBe(9000);
    expect(biryani?.current_price_paise).toBe(12500);
    expect(friedRice?.current_price_paise).toBe(12000);

    // 3. Record Chicken ₹90 (qty 1), Chicken ₹70 (qty 2), Normal Fish (qty 1), Special Fish (qty 1)
    const nowIso = new Date().toISOString();
    const c90Purchase = await api.addMessPurchase(studentA.id, {
      food_item_id: chicken90!.id,
      unit_price_paise: 9000,
      quantity: 1,
      meal_time: 'lunch',
      purchased_at: nowIso,
    });
    expect(c90Purchase.total_paise).toBe(9000);

    await api.addMessPurchase(studentA.id, {
      food_item_id: chicken70!.id,
      unit_price_paise: 7000,
      quantity: 2,
      meal_time: 'dinner',
      purchased_at: nowIso,
    });
    await api.addMessPurchase(studentA.id, {
      food_item_id: normalFish!.id,
      unit_price_paise: 5000,
      quantity: 1,
      meal_time: 'lunch',
      purchased_at: nowIso,
    });
    await api.addMessPurchase(studentA.id, {
      food_item_id: specialFish!.id,
      unit_price_paise: 7500,
      quantity: 1,
      meal_time: 'dinner',
      purchased_at: nowIso,
    });

    // 4. Update Chicken ₹90 menu price to ₹105 and verify historical purchase is untouched!
    await api.updateFoodItemPrice(studentA.id, chicken90!.id, 10500);
    ws = await api.loadWorkspace(studentA.id);
    const reloadedOldPurchase = ws.messPurchases.find((m) => m.id === c90Purchase.id);
    expect(reloadedOldPurchase?.unit_price_paise_snapshot).toBe(9000);
    expect(reloadedOldPurchase?.total_paise).toBe(9000);
    expect(ws.foodItems.find((f) => f.slug === 'chicken_thali_90')?.current_price_paise).toBe(10500);

    // 5. Custom evening snack with manual price (Chicken Roll ₹40 × 2 = ₹80 + custom Ghugni ₹25)
    await api.addSnackPurchase(studentA.id, {
      food_name: 'Chicken Roll',
      unit_price_paise: 4000,
      quantity: 2,
      purchased_at: nowIso,
    });
    await api.addSnackPurchase(studentA.id, {
      food_name: 'Hostel Gate Ghugni',
      unit_price_paise: 2500,
      quantity: 1,
      purchased_at: nowIso,
    });

    // 6. Income + Internal Transfer (must NOT double-count transfer!)
    const todayDate = nowIso.slice(0, 10);
    await api.addIncomeRecord(studentA.id, {
      source: 'freelancing',
      title: 'Web Fix Gig',
      amount_paise: 100000, // ₹1,000
      received_date: todayDate,
      account_name: 'SBI',
      is_internal_transfer: false,
    });
    await api.addIncomeRecord(studentA.id, {
      source: 'transfer',
      title: 'SBI to GPay Wallet',
      amount_paise: 50000, // ₹500 internal transfer
      received_date: todayDate,
      account_name: 'GPay',
      is_internal_transfer: true,
    });

    // 7. Add & Delete a general transaction
    const tempTx = await api.addTransaction(studentA.id, {
      type: 'expense',
      category_name: 'Photocopy',
      category_group: 'ACADEMICS',
      description: 'Lab Notes Print',
      amount_paise: 4500,
      occurred_at: nowIso,
      payment_method: 'Cash',
    });
    await api.deleteTransaction(studentA.id, tempTx.id);

    // 8. Verify Dashboard Summary & Hostel Analytics math
    ws = await api.loadWorkspace(studentA.id);
    const summary = computeDashboardSummary(
      ws.profile,
      ws.transactions,
      ws.incomeRecords,
      ws.budgets,
      monthKey
    );
    // Income: ₹5,000 pocket money + ₹1,000 freelancing = ₹6,000 (transfer ₹500 excluded!)
    expect(summary.totalMonthlyIncomePaise).toBe(600000);
    // Expenses: Mess (90 + 140 + 50 + 75 = 355) + Snacks (80 + 25 = 105) = ₹460
    expect(summary.totalMonthlyExpensesPaise).toBe(46000);
    expect(summary.availableBalancePaise).toBe(554000);

    const hostel = computeHostelAnalytics(
      ws.messPurchases,
      ws.snackPurchases,
      ws.hostelExpenses,
      monthKey
    );
    expect(hostel.normalFishPaise).toBe(5000);
    expect(hostel.specialFishPaise).toBe(7500);
    expect(hostel.totalFishPaise).toBe(12500);
    expect(hostel.chicken70Paise).toBe(14000);
    expect(hostel.chicken90Paise).toBe(9000);
    expect(hostel.totalChickenPaise).toBe(23000);
    expect(hostel.totalMessPaise).toBe(35500);
    expect(hostel.totalSnackPaise).toBe(10500);
    expect(hostel.combinedFoodPaise).toBe(46000);

    // 9. Smart Insights reflect real data
    const insights = generateSmartInsights(summary, hostel, ws.transactions, ws.messPurchases, monthKey);
    expect(insights.some((i) => i.title.includes('₹105') && i.title.includes('evening snacks'))).toBe(true);
    expect(insights.some((i) => i.title.includes('Chicken Thali ₹90 1 time'))).toBe(true);

    // 10. CSV Export
    const csv = exportTransactionsToCSV(ws.transactions);
    expect(csv).toContain('Chicken Thali — ₹90');
    expect(csv).toContain('Hostel Gate Ghugni');

    // 11. Logout, Login persistence, and User B Isolation
    await api.logout();
    expect(await api.getCurrentUser()).toBeNull();

    const { profile: studentB } = await api.register({
      full_name: 'Rohan Das',
      email: 'rohan@hithaldia.ac.in',
      password: 'password456',
      student_id_roll: '23/IT/019',
      department: 'Information Technology (IT)',
      academic_year: '2nd Year',
      current_semester: 3,
      hostel_info: 'Block A',
      monthly_pocket_money_paise: 400000,
    });

    const wsB = await api.loadWorkspace(studentB.id);
    expect(wsB.transactions).toHaveLength(0);
    expect(wsB.messPurchases).toHaveLength(0);

    // Student B cannot create shared expense in Student A's private group
    const groupA = await api.createRoommateGroup(studentA.id, 'Room 204', 'Block B', 'Arnab');
    await expect(
      api.addSharedExpense(studentB.id, {
        group_id: groupA.id,
        paid_by_member_id: 'fake',
        title: 'Unauthorized',
        total_amount_paise: 10000,
        split_mode: 'equal',
        occurred_at: nowIso,
        splits: [{ member_id: 'fake', share_amount_paise: 10000 }],
      })
    ).rejects.toThrow(/Not authorized/i);

    // Re-login as Student A and verify persistence
    await api.logout();
    const reloggedA = await api.login('arnab@hithaldia.ac.in', 'password123');
    expect(reloggedA.id).toBe(studentA.id);
    const persistedA = await api.loadWorkspace(reloggedA.id);
    expect(persistedA.messPurchases).toHaveLength(4);
    expect(persistedA.snackPurchases).toHaveLength(2);
  });
});
