# TicketDesk — OOP Ticket Booking System

A kinetic-intro & dark industrial **Object-Oriented Programming (OOP)** ticket booking system built with vanilla HTML, CSS, and modular ES6 JavaScript classes, compatible with both `file://` (double-click `index.html`) and local HTTP servers.

## Project Structure

```text
ticketsystem/
├── index.html                   # Kinetic SVG intro + Login host + script loader
├── dashboard/
│   └── index.html               # Standalone booking dashboard (/dashboard)
├── styles.css                   # Scoped dark industrial dashboard & modal styles
├── README.md                    # System documentation
├── assets/
│   ├── icons/
│   │   ├── google.svg           # Sign-in button icon
│   │   └── facebook.svg         # Sign-in button icon
│   └── img/
│       ├── favicon.png          # Cropped square TS monogram favicon
│       ├── letter-i.png         # Kinetic title photo asset (I)
│       ├── letter-k.png         # Kinetic title photo asset (K)
│       ├── letter-t.png         # Filled-in photo asset for merged T
│       ├── station-strip.png    # Station photo strip below DESK
│       └── sidebar-ts.png       # Cropped T.S industrial monogram
└── src/
    ├── config.js                # Destinations, add-ons, discount tiers, storage keys
    ├── models/
    │   ├── User.js              # Staff credentials, authentication, role helpers
    │   ├── Booking.js           # Booking record model & CSV row serializer
    │   └── BookingLinkedList.js # Singly-linked list (O(1) prepend, CRUD, single-pass analytics)
    ├── utils/
    │   ├── ReceiptFormatter.js  # Monospace receipt formatter & .txt exporter
    │   └── FileStorage.js       # LocalStorage persistence, TXN IDs, CSV export
    ├── views/
    │   ├── LoginView.js         # Auth form, show-password toggle, 3-attempt lockout
    │   ├── SalesReportModal.js  # End-of-Shift summary modal, route breakdown & CSV export
    │   └── DashboardView.js     # New Booking, Progressive Live Receipt & Transactions
    └── App.js                   # TicketApp controller
```

## Demo Credentials

- **Admin (`Operations`):** `admin` / `desk2026`
- **Cashier (`Front Desk`):** `cashier` / `shift2026`

## Implemented Features & Validation

- **Login**: Enter-to-submit, Show Password toggle, and 3-attempt lockout with security alert.
- **New Booking**: Collapsed Destination/Movie selector, Regular/VIP tier toggle, quantity stepper (`min >= 1`), add-ons, discount tiers (`0%`, `10%`, `20%`), seat capacity counter (`50/50`) with overbooking prevention, auto-comma cash tendered formatting, live green/red cash validation outline + change indicator, and `Reset`.
- **Progressive Live Receipt**: Populates lines one by one as details are entered or computed, with `.txt` receipt download and smooth scroll-to-top on `Compute bill`.
- **Separate Labor Panels**: `New Booking`, `Transactions` (recent bookings table with `Edit`, `Void`, and `Export CSV`), and `Shift Report` (End-of-Shift Summary modal with route breakdown).
- **Input Validation**: Enforces `Compute Bill` before `Confirm Booking` (`isBillComputed` resets on any edit), rejects empty/non-numeric/negative cash, and displays exact remaining balance on insufficient cash.

## Data Structures, CRUD & Loop Optimization

- **Linked List (`src/models/BookingLinkedList.js`)**:
  - `BookingNode { data, next }` singly-linked list with `head`, `tail`, `length`, and O(1) cached `totalTickets` / `totalRevenue`.
  - **Traverse**: `traverse(callback)` walks nodes with `while (current !== null) { ... current = current.next; }`.
  - **Insert**: `prepend(booking)` (O(1) newest-first head insert) and `append(booking)` (O(1) tail insert on load).
  - **Search**: `findById(bookingId)` traverses with `while (current !== null)` until `current.data.bookingId === bookingId`.
  - **Update**: `updateCustomerById(bookingId, newCustomerName)` edits the matched node in place.
  - **Delete**: `deleteById(bookingId)` handles empty list (`!this.head`), deleting the head (`this.head = this.head.next`), and deleting middle/tail nodes (`prev.next = current.next`) while restoring seat capacity in the UI.
- **Array-of-Objects CRUD (`src/views/DashboardView.js`)**:
  - **Create**: `this.bookingRecords.push(booking)`
  - **Read**: `this.bookingRecords.find((b) => b.bookingId === id)`
  - **Update**: `this.bookingRecords = this.bookingRecords.map((b) => b.bookingId === id ? { ...b, customerName } : b)`
  - **Delete**: `this.bookingRecords = this.bookingRecords.filter((b) => b.bookingId !== id)`
- **Objects & Key Inspection (`BookingLinkedList.js`, `SalesReportModal.js`)**:
  - Builds a dynamic `byDestination` map (create/update route keys and `delete` zero-ticket entries).
  - Uses `Object.keys()`, `Object.values()`, and `Object.entries()` alongside `this` methods inside ES6 classes.
- **Advanced Loops & O(n) Optimization**:
  - **Classic `for`**: `for (let i = 0; i < initialItems.length; i += 1)` and pointer `for (let node = this.head, i = 0; node !== null; node = node.next, i += 1)` for `toArray()` and `renderHistory()`.
  - **`for...in`**: Renders per-destination rows in `SalesReportModal.js`.
  - **`for...of`**: Iterates the iterable `BookingLinkedList` (`Symbol.iterator`) in `FileStorage.exportCSV()`.
  - **Single-Pass O(n)**: `computeShiftMetrics()` aggregates total tickets, gross revenue, Regular/VIP breakdowns, and per-route totals in one pass instead of multiple `.filter()` / `.reduce()` passes — avoiding nested O(n²) loops.

## How to Run

Serve the folder locally with Node.js (zero dependencies, clean `/dashboard` routing):

```bash
node server.js
```

Then open `http://localhost:8080`.
