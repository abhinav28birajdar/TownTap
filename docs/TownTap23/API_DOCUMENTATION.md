# API changes in build 23

Send an authenticated Appwrite execution to marketplace-api. The JSON body contains an action and its parameters. Successful responses wrap the result in `data`. Errors expose a short `error` value. Reconcile after a conflict before repeating a mutation. Payment actions are rate limited.

| Action | Input and behavior |
| --- | --- |
| capabilities | Check payments, paymentHistory, workflows, advanced, push and deliveryRoutes before showing a gated control |
| startPayment | The customer sends recordId for a pending visit. Returns an ephemeral clientSecret for the current attempt. The server uses the reserved amount in paise |
| paymentRefresh | An owner or customer sends recordId to reconcile with Stripe |
| cancelPayment | Either party can end an unpaid checkout. The pending request reverts to cash after the provider confirms cancellation |
| requestCardRefund | The customer submits recordId and reason on an eligible completed or cancelled visit |
| issueCardRefund | The owner submits recordId, current revision and amountMinor. A retry uses the stored request key and amount |
| accountRequest | Deletion and shop closure open a support review with unresolved transaction checks |
| privacyStatus, withdrawPrivacy | Read the owner-scoped request or withdraw a pending request using its revision |

The media function accepts GET /health for a minimal public check of category table connectivity. It accepts POST /stripe/webhook with a Stripe-Signature header and the untouched request body. Other public media operations retain their private ticket requirement. Never log execution responses, secret-bearing request data or provider signatures.
