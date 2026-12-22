window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.CONFIG = {
  STORAGE_KEY: 'tb_bookings_v1',
  SEATS_KEY: 'tb_seats_remaining_v1',
  TOTAL_SEATS: 50,
  DESTINATIONS: [
    { name: 'Manila -> Boracay (Express)', regular: 1200, vip: 2200 },
    { name: 'Manila -> Palawan (Direct)', regular: 1500, vip: 2600 },
    { name: 'IMAX: Neon Horizon', regular: 480, vip: 850 },
    { name: 'Concert: Harbor Nights', regular: 950, vip: 1800 },
  ],
  ADD_ONS: [
    { id: 'meal', label: 'Snack / Meal Combo', price: 180 },
    { id: 'bag', label: 'Priority Baggage / Fast-Lane', price: 250 },
    { id: 'ins', label: 'Travel / Booking Insurance', price: 120 },
  ],
  DISCOUNTS: {
    none: { label: 'None (0%)', rate: 0 },
    student: { label: 'Student (10%)', rate: 0.10 },
    senior: { label: 'Senior Citizen / PWD (20%)', rate: 0.20 },
  },
};
