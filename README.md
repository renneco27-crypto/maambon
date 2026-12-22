# TicketDesk — OOP Ticket Booking System

A kinetic-intro & dark industrial **Object-Oriented Programming (OOP)** ticket booking system built with vanilla HTML, CSS, and modular ES6 JavaScript classes, compatible with both `file://` (double-click `index.html`) and local HTTP servers.

## Project Structure

```text
ticketsystem/
├── index.html                   # Kinetic SVG intro + Sign-in host + script loader
├── styles.css                   # Scoped dark industrial dashboard & modal styles
├── README.md                    # System documentation
├── assets/
│   ├── icons/
│   │   ├── google.svg           # Sign-in button icon
│   │   └── facebook.svg         # Sign-in button icon
│   └── img/
│       ├── letter-i.png         # Kinetic title photo asset
│       ├── letter-k.png         # Kinetic title photo asset
│       ├── station-strip.png    # Station photo strip
│       └── sidebar-ts.png       # Cropped T.S industrial monogram
└── src/
    ├── config.js                # Destinations, add-ons, discount tiers, storage keys
    ├── models/
    │   ├── User.js              # Staff credentials, authentication, role helpers
    │   └── Booking.js           # Booking record model & CSV row serializer
    ├── utils/
    │   ├── ReceiptFormatter.js  # Monospace receipt formatter & .txt exporter
    │   └── FileStorage.js       # LocalStorage persistence, TXN IDs, CSV export
    ├── views/
    │   ├── LoginView.js         # Auth form, show-password toggle, 3-attempt lockout
    │   ├── SalesReportModal.js  # End-of-Shift summary modal & CSV export
    │   └── DashboardView.js     # New Booking, Progressive Live Receipt & Transactions
    └── App.js                   # TicketApp controller
```

## Demo Credentials

- **Admin (`Operations`):** `admin` / `desk2026`
- **Cashier (`Front Desk`):** `cashier` / `shift2026`

## Implemented Features & Validation

- **Login**: Enter-to-submit, Show Password toggle, and 3-attempt lockout with security alert.
- **New Booking**: Collapsed Destination/Movie selector, Regular/VIP tier toggle, quantity stepper (`min >= 1`), add-ons, discount tiers (`0%`, `10%`, `20%`), seat capacity counter (`50/50`) with overbooking prevention, and `Reset / Clear`.
- **Progressive Live Receipt**: Populates lines one by one as details are entered or computed, with `.txt` receipt download.
- **Separate Labor Panels**: `New Booking`, `Transactions` (recent bookings table + `Export CSV`), and `Shift Report` (End-of-Shift Summary modal).
- **Input Validation**: Enforces `Compute Bill` before `Confirm Booking` (`isBillComputed` resets on any edit), rejects empty/non-numeric/negative cash, and displays exact remaining balance on insufficient cash.

## How to Run

Double-click `index.html` in your browser, or run:

```bash
python -m http.server 8080
```
