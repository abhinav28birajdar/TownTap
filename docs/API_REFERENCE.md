# API reference

Use a synchronous authenticated POST execution of `marketplace-api`. Pass a JSON object with `action` and the relevant identifiers and values. The function returns `{data}` or an error response. The function accepts current verified accounts and limits requests per account and minute. Client-supplied account IDs never establish caller authority.

| Area | Action names |
| --- | --- |
| Business | submitBusiness, decideBusiness, addMember, resolveInvite |
| Listings | createOffering, setOfferingActive, restock |
| Scheduling and fulfillment | availability, book, order, reschedule, changeStatus |
| Business records | listBusinessRecords, getBusinessRecord |
| Communication | message, readNotification, sendLocation, addressSearch, review |

`book`, `order`, `message`, `createOffering` and `restock` accept a request ID. Reuse that ID with the same payload when the outcome is unknown. Scheduling checks are advisory. Only successful booking transactions reserve a slot.
