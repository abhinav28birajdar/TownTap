# Stripe test checkout

The provider switch permits only test keys on a separate Appwrite project. The permanent project is explicitly excluded. The checkout is for appointments. Product orders retain the existing cash flow.

1. Apply the schema and deploy both API and media functions on staging. Register the HTTPS media origin plus /stripe/webhook in the Stripe sandbox. Preserve the raw body and Stripe-Signature header.
2. Subscribe to payment_intent.succeeded, payment_intent.payment_failed, payment_intent.canceled, payment_intent.processing, refund.created, refund.updated, refund.failed and charge.refunded.
3. Set STRIPE_MODE to test, TOWNTAP_STRIPE_PROJECT_ID to the isolated Appwrite ID and store matching Stripe test and webhook secrets on both functions. Supply only the matching test publishable key to a native staging build.
4. Create a future booking with an approved shop. Exercise a successful payment, authentication challenge, cancellation, decline, timeout and retry. Check both participants and a denied outsider. Verify only one charge, confirmation, reminder and receipt.
5. Replay an event. Send invalid signatures and a wrong account. Test full and partial refunds, failure and pending settlement. Confirm net receipts after server reconciliation. Check for unresolved creation or refund attempts before the 20-hour retry limit. Never manually retry a charge by creating a second intent.

TownTap checks provider amount, currency, project, mode, attempt, captured amount and booking participants. Client success cannot confirm a booking. A late success requires refund review. A paid customer can accept an owner-proposed time without reopening checkout.

Before enabling real money, the operator needs an eligible merchant account, a documented seller payout model, currency and method approval, refund ownership, taxes, reconciled reporting, legal review and an independently reviewed live-mode implementation. No live-mode switch is supplied.

See [PaymentSheet](https://docs.stripe.com/payments/accept-a-payment?platform=react-native), [signature verification](https://docs.stripe.com/webhooks/signature) and [refund status](https://docs.stripe.com/refunds).
