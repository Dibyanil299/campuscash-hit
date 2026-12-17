import { describe, expect, it } from 'vitest';
import {
  canModifyCancellationForDate,
  computeMessBillingSummary,
  computePendingMissedMealFines,
  DEFAULT_MESS_OPERATIONAL_SETTINGS,
  isMealExemptByLeave,
  listLeaveExemptMeals,
  MISSED_MEAL_FINE_PAISE,
} from '../lib/messRules';
import { LocalSandboxBackend } from '../services/backend';
import type { HostelLeaveRequest } from '../types/domain';

describe('Feature 7 QA: Custom Meals, Fines, Cancellations, Partial-Day Leaves & Admin Ops', () => {
  it('verifies all four missed-meal fine amounts and deadline gating', () => {
    expect(MISSED_MEAL_FINE_PAISE.breakfast).toBe(2000); // ₹20
    expect(MISSED_MEAL_FINE_PAISE.lunch).toBe(3500); // ₹35
    expect(MISSED_MEAL_FINE_PAISE.evening_snacks).toBe(2000); // ₹20
    expect(MISSED_MEAL_FINE_PAISE.dinner).toBe(3500); // ₹35

    const createdAt = '2026-12-16T00:00:00.000Z';
    const settings = { ...DEFAULT_MESS_OPERATIONAL_SETTINGS };

    // Before breakfast deadline (09:30 on 17 Dec) -> 0 fines for 17 Dec
    const beforeBreakfast = computePendingMissedMealFines({
      accountCreatedAt: createdAt,
      messPurchases: [],
      cancellations: [],
      leaves: [],
      existingFines: [],
      settings,
      now: new Date(2026, 11, 17, 9, 30, 0),
      lookbackDays: 0,
    });
    expect(beforeBreakfast).toHaveLength(0);

    // After dinner deadline (22:30 on 17 Dec) -> all 4 fines generated for 17 Dec
    const afterDinner = computePendingMissedMealFines({
      accountCreatedAt: createdAt,
      messPurchases: [],
      cancellations: [],
      leaves: [],
      existingFines: [],
      settings,
      now: new Date(2026, 11, 17, 22, 30, 0),
      lookbackDays: 0,
    });
    expect(afterDinner.map((f) => [f.meal_type, f.amount_paise])).toEqual([
      ['breakfast', 2000],
      ['lunch', 3500],
      ['evening_snacks', 2000],
      ['dinner', 3500],
    ]);
  });

  it('calculates partial-day hostel leaves according to actual meal schedules', () => {
    const settings = { ...DEFAULT_MESS_OPERATIONAL_SETTINGS };
    const leave: HostelLeaveRequest = {
      id: 'lv1',
      user_id: 'u1',
      student_name: 'Arnab',
      student_roll: '23/CSE/042',
      departure_date: '2026-12-17',
      departure_time: '10:00', // 10 AM
      return_date: '2026-12-22',
      return_time: '18:00', // 6 PM
      reason: 'Home visit',
      status: 'approved',
      admin_note: '',
      reviewed_by: 'admin1',
      reviewed_at: '',
      created_at: '',
      updated_at: '',
    };

    // 17 Dec (depart 10 AM): Breakfast (07:30-10:00) NOT exempt; Lunch/Snacks/Dinner EXEMPT
    expect(isMealExemptByLeave('2026-12-17', 'breakfast', [leave], settings)).toBe(false);
    expect(isMealExemptByLeave('2026-12-17', 'lunch', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-17', 'evening_snacks', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-17', 'dinner', [leave], settings)).toBe(true);

    // Full middle days exempt
    expect(isMealExemptByLeave('2026-12-19', 'breakfast', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-19', 'dinner', [leave], settings)).toBe(true);

    // 22 Dec (return 6 PM): Breakfast, Lunch, Snacks EXEMPT; Dinner (19:30-22:00) NOT exempt
    expect(isMealExemptByLeave('2026-12-22', 'breakfast', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-22', 'lunch', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-22', 'evening_snacks', [leave], settings)).toBe(true);
    expect(isMealExemptByLeave('2026-12-22', 'dinner', [leave], settings)).toBe(false);

    // Total meals = 3 (Dec 17) + 4*4 (Dec 18-21) + 3 (Dec 22) = 22 meals
    expect(listLeaveExemptMeals(leave, settings)).toHaveLength(22);
  });

  it('enforces cancellation deadlines and disables fines for permanently cancelled services', () => {
    const settings = {
      ...DEFAULT_MESS_OPERATIONAL_SETTINGS,
      breakfast_status: 'permanently_cancelled' as const,
      evening_snacks_status: 'permanently_cancelled' as const,
      cancellation_deadline_time: '22:00',
    };

    // Modifying 18 Dec cancellation at 21:30 on 17 Dec -> allowed
    expect(canModifyCancellationForDate('2026-12-18', settings, new Date(2026, 11, 17, 21, 30, 0))).toBe(true);
    // Modifying 18 Dec cancellation at 22:05 on 17 Dec -> blocked
    expect(canModifyCancellationForDate('2026-12-18', settings, new Date(2026, 11, 17, 22, 5, 0))).toBe(false);

    // Permanently cancelled breakfast & snacks never generate fines; only lunch & dinner remain
    const fines = computePendingMissedMealFines({
      accountCreatedAt: '2026-12-16T00:00:00.000Z',
      messPurchases: [],
      cancellations: [],
      leaves: [],
      existingFines: [],
      settings,
      now: new Date(2026, 11, 17, 22, 30, 0),
      lookbackDays: 0,
    });
    expect(fines.map((f) => f.meal_type)).toEqual(['lunch', 'dinner']);
  });

  it('integrates custom meals, outside food separation, duplicate fine prevention, admin leave approval, and backward compatibility', async () => {
    const api = new LocalSandboxBackend();

    // Backward compatibility: pre-existing student record without explicit role defaults cleanly
    const { profile: admin } = await api.register({
      full_name: 'Mess Admin',
      email: 'admin@hithaldia.ac.in',
      password: 'password123',
      student_id_roll: 'ADMIN/01',
      department: 'Computer Science & Engineering (CSE)',
      academic_year: '4th Year',
      current_semester: 7,
      hostel_info: 'Admin Office',
      monthly_pocket_money_paise: 0,
      role: 'admin',
    });

    const { profile: student } = await api.register({
      full_name: 'Arnab Student',
      email: 'student@hithaldia.ac.in',
      password: 'password123',
      student_id_roll: '23/CSE/101',
      department: 'Computer Science & Engineering (CSE)',
      academic_year: '2nd Year',
      current_semester: 3,
      hostel_info: 'Block B',
      monthly_pocket_money_paise: 500000,
    });

    // Backdate student creation to Dec 17 00:00 local so Dec 17 deadlines are evaluated
    const raw = JSON.parse(localStorage.getItem('campuscash_hit_db_v1')!);
    const stIdx = raw.profiles.findIndex((p: { id: string }) => p.id === student.id);
    raw.profiles[stIdx].created_at = new Date(2026, 11, 17, 0, 0, 0).toISOString();
    localStorage.setItem('campuscash_hit_db_v1', JSON.stringify(raw));

    // 1. Custom Breakfast: Paratha ₹30 + Tea ₹10 = ₹40 (in Hostel Mess register)
    const customBreakfast = await api.addCustomMessPurchase(student.id, {
      meal_time: 'breakfast',
      purchased_at: '2026-12-17T08:30:00',
      custom_items: [
        { name: 'Paratha', price_paise: 3000, quantity: 1 },
        { name: 'Tea', price_paise: 1000, quantity: 1 },
      ],
    });
    expect(customBreakfast.total_paise).toBe(4000);

    // 2. Outside food: Egg Roll ₹40 -> personal expenditure ONLY, NOT in mess_purchases!
    await api.addTransaction(student.id, {
      type: 'expense',
      category_name: 'Outside Food',
      category_group: 'FOOD',
      description: 'Egg Roll',
      amount_paise: 4000,
      occurred_at: '2026-12-17T17:30:00',
      payment_method: 'UPI',
    });

    // 3. Cancel Dinner for Dec 17
    await api.saveMealCancellationsForDate(student.id, '2026-12-17', ['dinner']);

    // 4. Admin disables Evening Snacks permanently
    await api.updateMessOperationalSettings(admin.id, {
      evening_snacks_status: 'permanently_cancelled',
    });

    // 5. Evaluate fines at 2026-12-17 22:30 -> ONLY Lunch (₹35) should be fined!
    // (Breakfast was eaten, Evening Snacks discontinued, Dinner cancelled)
    const evalTime = new Date(2026, 11, 17, 22, 30, 0);
    const finesFirst = await api.evaluateMissedMealFines(student.id, evalTime);
    expect(finesFirst).toHaveLength(1);
    expect(finesFirst[0].meal_type).toBe('lunch');
    expect(finesFirst[0].amount_paise).toBe(3500);

    // Running again prevents duplicate fines!
    const finesSecond = await api.evaluateMissedMealFines(student.id, evalTime);
    expect(finesSecond).toHaveLength(0);

    // 6. Submit leave covering Dec 17 10:00 -> Dec 18 18:00 and Admin approves -> waives Dec 17 Lunch fine!
    const leave = await api.submitHostelLeave(student.id, {
      departure_date: '2026-12-17',
      departure_time: '10:00',
      return_date: '2026-12-18',
      return_time: '18:00',
      reason: 'Family event',
    });
    await api.reviewHostelLeave(admin.id, leave.id, 'approved', 'Approved');

    const ws = await api.loadWorkspace(student.id);
    expect(ws.missedMealFines).toHaveLength(0);
    // Outside food stays separate; Mess billing = ₹40 (Breakfast) + ₹0 fines = ₹40
    const billing = computeMessBillingSummary(
      ws.messPurchases,
      ws.missedMealFines,
      ws.mealCancellations,
      ws.hostelLeaves,
      ws.messSettings,
      '2026-12'
    );
    expect(billing.breakfastPaise).toBe(4000);
    expect(billing.totalFinesPaise).toBe(0);
    expect(billing.totalMessBillPaise).toBe(4000);
    expect(ws.transactions.some((t) => t.category_name === 'Outside Food' && t.amount_paise === 4000)).toBe(true);
  });
});
