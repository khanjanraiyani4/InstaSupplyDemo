# InstaSupply Build Test — Step 1 Plan

## 1. Database tables and who can read or write them

We will use Supabase Row Level Security (RLS) to protect the data. Important actions, like payment confirmation and changing user roles, will be done by the backend. The secret service-role key will never be added to the mobile app.

| Table | What it stores | Who can read it | Who can write it |
|---|---|---|---|
| `profiles` | User details and role (Customer or Driver) | A user can read their own profile | A user can update basic details. Only trusted backend/admin can change roles |
| `products` | Product names and prices | Signed-in users can see available products | Only trusted backend/admin can add or change products |
| `orders` | Customer orders and order status | Customer can see their own orders. Assigned driver can see order details needed for delivery | Customer asks backend to create or cancel an order. Backend updates payment and order status |
| `order_items` | Products and quantities in an order | Order owner; assigned driver only when needed | Backend adds items and uses prices from the database |
| `payments` | Stripe payment ID and payment status | Customer can see their own payment status. Driver cannot see payment details | Only backend/webhook can change payment records |
| `deliveries` | Driver assigned to an order and delivery status | Customer can see their delivery. Driver can see deliveries assigned to them | Backend assigns drivers. Assigned driver can update pickup and delivery status |
| `driver_locations` | Driver's latest location | Customer can see the assigned driver's location during their active delivery. Driver can access their own location | Driver app sends its location during an active delivery; backend checks permission |
| `device_tokens` | Tokens used for push notifications | User can see their own tokens | User can add or remove their own token; backend sends notifications |

The app will not trust the role, price, payment status, order owner, or driver assignment sent by the phone. The backend and RLS will check these values.

## 2. How the money moves, and what can go wrong

1. Customer places an order. The backend checks the products and quantities, gets the prices from the database, calculates the total, and saves the order as `pending_payment`.
2. The app asks a Supabase Edge Function to start payment. The function checks the order and creates or reuses a Stripe test payment.
3. Stripe sends payment confirmation to the backend. The backend checks that the message is genuine.
4. The backend marks the order as paid and confirmed only after Stripe confirms payment. A success message in the app alone is not enough.
5. After payment is confirmed, the backend assigns a driver and creates the delivery. If assignment fails, it can try again without charging the customer again.
6. The backend checks the order status before cancellation. If money was paid, the refund status is saved and handled safely.

**What can go wrong and how we handle it**

- **Customer taps Pay twice:** Use Stripe's idempotency key and reuse the same payment where possible, so the customer is not charged twice.
- **Two payments start at the same time:** Backend checks and locks the order before processing. If an extra payment happens, create only one delivery and safely handle the extra charge/refund.
- **Payment fails:** Order stays unpaid. No delivery is created. The customer can try again.
- **App closes or internet stops after payment:** App checks the order status with the backend. It does not start a new payment just because the response was missing.
- **Stripe sends the same confirmation more than once:** Backend processes it only once, so it does not create extra deliveries.
- **Payment succeeds but driver assignment fails:** Keep the order paid and retry assigning a driver. Do not charge again.
- **Customer cancels at the same time payment or pickup happens:** Backend checks the latest order status before allowing cancellation.
- **Refund is requested more than once:** Backend checks the refund status and avoids sending the same refund twice.
- **User tries to open someone else's data:** RLS and backend checks block access.
- **Driver goes offline or app runs in background:** Send location updates when possible and show when the location was last updated.
- **Push notification does not arrive or is opened later:** Test notifications in all required Android app states and open the correct delivery when tapped.
- **Driver battery is below 20%:** The custom Swift/Kotlin module reads battery level and low-power mode and warns the driver before delivery.

## 3. Assumptions where the brief is not clear

- A small list of sample products is enough.
- Customer and Driver use the same React Native app, but see different screens.
- We can choose a simple way to assign deliveries to drivers.
- Each delivery will have one assigned driver.
- Customer can cancel before the driver picks up the order. The exact cancellation and refund rule will be explained in the README.
- Stripe and phone OTP will use test mode; no real money will be charged.
- Driver location will be shared only during an active delivery and only with that order's customer.
- We can choose the map provider and product images. The main requirement is live driver tracking.
