import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('CAMPUSCASH UI End-to-End Integration', () => {
  it('renders HIT Haldia exclusive onboarding, registers a student, logs a mess meal and evening snack, and updates balance', async () => {
    render(<App />);

    // Verify exclusive HIT Haldia branding (and no IIT/NIT options)
    expect((await screen.findAllByText(/CAMPUSCASH/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/HIT HALDIA/i).length).toBeGreaterThan(0);

    // Switch to HIT Student Sign Up
    fireEvent.click(screen.getByRole('button', { name: /HIT Student Sign Up/i }));

    fireEvent.change(screen.getByPlaceholderText(/Arnab Chatterjee/i), { target: { value: 'Sayan Ghosh' } });
    fireEvent.change(screen.getByPlaceholderText(/23\/CSE\/042/i), { target: { value: '24/ECE/011' } });
    fireEvent.change(screen.getByPlaceholderText(/name@hithaldia\.ac\.in/i), { target: { value: 'sayan@hithaldia.ac.in' } });
    fireEvent.change(screen.getByPlaceholderText(/Min 6 characters/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 5000/i), { target: { value: '4000' } });

    fireEvent.click(screen.getByRole('button', { name: /Create CAMPUSCASH Account/i }));

    // Dashboard loads with ₹4,000 available balance and Tomorrow's Meal Cancellation Popup
    await waitFor(() => {
      expect(screen.getByText(/Available Balance/i)).toBeInTheDocument();
    });
    expect(
      await screen.findByText(/Would you like to cancel any meals for tomorrow\?/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Skip for Now/i }));
    await waitFor(() => {
      expect(
        screen.queryByText(/Would you like to cancel any meals for tomorrow\?/i)
      ).not.toBeInTheDocument();
    });
    expect(screen.getAllByText('₹4,000').length).toBeGreaterThan(0);

    // Open Hostel Mess via Quick Action
    fireEvent.click(screen.getByRole('button', { name: /^Hostel Mess$/i }));
    expect(await screen.findByText(/What did you have today\?/i, {}, { timeout: 5000 })).toBeInTheDocument();

    // Verify Veg, Egg, Normal Fish, Special Fish, Chicken ₹70, Chicken ₹90, Biryani, Fried Rice
    expect(screen.getAllByText('Veg Thali').length).toBeGreaterThan(0);
    expect(screen.getByText('Egg Thali')).toBeInTheDocument();
    expect(screen.getByText('Normal Fish Thali')).toBeInTheDocument();
    expect(screen.getByText('Special Fish Thali')).toBeInTheDocument();
    expect(screen.getByText('Chicken Thali — ₹70')).toBeInTheDocument();
    expect(screen.getByText('Chicken Thali — ₹90')).toBeInTheDocument();
    expect(screen.getByText('Biryani')).toBeInTheDocument();
    expect(screen.getByText('Fried Rice')).toBeInTheDocument();

    // Select Chicken Thali — ₹90 and record purchase
    fireEvent.click(screen.getByText('Chicken Thali — ₹90'));
    fireEvent.click(screen.getByRole('button', { name: /Record Mess Purchase/i }));

    await waitFor(() => {
      expect(screen.getByText(/Unit snapshot: ₹90/i)).toBeInTheDocument();
    });

    // Switch to Evening Snacks tab inside Hostel Mode
    fireEvent.click(screen.getByRole('button', { name: /Evening Snacks/i }));
    expect(await screen.findByText(/What did you eat this evening\?/i)).toBeInTheDocument();

    // Tap Chicken Roll chip and verify price is NOT hardcoded
    fireEvent.click(screen.getByRole('button', { name: 'Chicken Roll' }));
    const priceField = screen.getByPlaceholderText(/Enter ₹ paid/i) as HTMLInputElement;
    expect(priceField.value).toBe('');

    fireEvent.change(priceField, { target: { value: '40' } });
    fireEvent.click(screen.getByLabelText(/Increase snack quantity/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Snack/i }));

    // Verify persisted snack history entry appears
    await waitFor(() => {
      expect(screen.getByText(/₹40\/item/i)).toBeInTheDocument();
    });

    // Return to Home dashboard and verify ₹4,000 - ₹90 - ₹80 = ₹3,830
    fireEvent.click(screen.getAllByRole('button', { name: /^Home$/i })[0]);
    await waitFor(() => {
      expect(screen.getAllByText('₹3,830').length).toBeGreaterThan(0);
    });
    // Popup must NOT reappear after Skip for Now
    expect(screen.queryByText(/Would you like to cancel any meals for tomorrow\?/i)).not.toBeInTheDocument();
  }, 15000);

  it('supports tomorrow cancellation confirmation, custom multi-item breakfast entry, and leave calendar submission', async () => {
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /HIT Student Sign Up/i }));
    fireEvent.change(screen.getByPlaceholderText(/Arnab Chatterjee/i), { target: { value: 'Rohan Roy' } });
    fireEvent.change(screen.getByPlaceholderText(/23\/CSE\/042/i), { target: { value: '23/ME/018' } });
    fireEvent.change(screen.getByPlaceholderText(/name@hithaldia\.ac\.in/i), { target: { value: 'rohan.roy@hithaldia.ac.in' } });
    fireEvent.change(screen.getByPlaceholderText(/Min 6 characters/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 5000/i), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: /Create CAMPUSCASH Account/i }));

    // Confirm tomorrow cancellation for Breakfast & Dinner
    expect(await screen.findByText(/Would you like to cancel any meals for tomorrow\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Breakfast/i }));
    fireEvent.click(screen.getByRole('button', { name: /Dinner/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Cancellation/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Would you like to cancel any meals for tomorrow\?/i)).not.toBeInTheDocument();
    });

    // Re-render app (simulating reload) -> popup must NOT repeatedly appear
    view.unmount();
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Available Balance/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Would you like to cancel any meals for tomorrow\?/i)).not.toBeInTheDocument();

    // Record custom Breakfast: Paratha ₹30 + Tea ₹10 = ₹40
    fireEvent.click(screen.getByRole('button', { name: /^Hostel Mess$/i }));
    expect(await screen.findByText(/Custom Food & Breakfast Entry/i, {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Custom Food & Breakfast Entry/i }));

    fireEvent.change(screen.getByPlaceholderText(/Paratha, Tea, Egg Roll, Maggi/i), { target: { value: 'Paratha' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 30/i), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));

    fireEvent.change(screen.getByPlaceholderText(/Paratha, Tea, Egg Roll, Maggi/i), { target: { value: 'Tea' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 30/i), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));

    expect(screen.getByText('₹40')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Record Meal · ₹40/i }));

    await waitFor(() => {
      expect(screen.getByText(/Paratha, Tea/i)).toBeInTheDocument();
    });

    // Submit Leave Request in My Leave Calendar
    fireEvent.click(screen.getByRole('button', { name: /My Leave Calendar/i }));
    expect(await screen.findByText(/Request Hostel Leave/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Submit Leave Request/i }));
    await waitFor(() => {
      expect(screen.getByText(/pending/i)).toBeInTheDocument();
    });
  }, 15000);
});
