# Contact-linked Fortis deposit
This draft is deliberately not wired to a production route or a payment provider. The current live $500 deposit and approval/decline routes are unchanged.

## Server contract
- Begin: same-origin POST with the intent (existing or new) and billing email. Use an approved transactional email and verification provider. Return a generic response before verification, regardless of customer existence. Rate-limit by recipient and source, and don't put email, codes, credentials or payment information in URLs or logs.
- Verify: use a short-lived, one-time challenge bound to the original billing email and intent. Use a short-lived HttpOnly, Secure, SameSite browser session; reject replay, cross-origin writes and missing CSRF/origin checks. Return no stored card/customer identifiers to the browser. Do not allow existing stored cards to be charged from this public flow.
- Checkout: accept first name, last name and practice name on the new path, or look up the existing contact using the verified billing email and merchant location. Binding and consent happen server-side. Use an unchecked affirmative consent control with version and timestamp; saving the card only permits Fortis vault storage, never a later charge. Only Fortis collects card data. Never read it from the browser, iframe, or network logs.
- Store: use a durable atomic checkout reservation, protect customer data, restrict retention and access, and confirm whether the Fortis gateway enforces duplicate prevention for a per-attempt reference on this exact Hosted Payment Page. Cache/reuse the same pending session across retries; uncertain outcomes must be reconciled before issuing a second one. Do not rely on a browser event as payment proof.
- Provider: use a ChiroCandy-authorized Fortis sandbox, a $500 HPP test template, and least-privilege server credentials for contacts, hosted checkout, transaction reads and vault verification. Follow Fortis’s customer-specific hosted checkout guidance. Never expose the HPP encryption key or API credentials, or run a live charge to validate this draft.
- Reconcile: verify transaction from Fortis with merchant location, contact, unique reference, approved $500 USD sale and (when opted in) a verified vault entry on the same contact. Record payment and card-vault outcome independently. Payment approval redirects to the current Step 2 audit. Audit completion and appointment booking are separate events. Keep the decline path intact.

## Go-live gates
1. Obtain a Fortis sandbox compatible with the current Gateway HPP, plus approved verification email and durable checkout storage. Keep the sandbox environment isolated from live Fortis credentials.
2. Run a new-contact test and an existing-contact test with vault consent. Verify exactly one contact for each, the fixed $500 description/amount, and a card entry on the same contact. Verify an unchecked consent case never creates a card entry.
3. Test duplicate/ambiguous emails, repeated and concurrent checkout attempts, wrong/expired verification, decline, refresh or return with an uncertain payment, and the exact Step 2 and decline routes. Test keyboard, desktop, and iPhone layouts.
4. Only after these pass, connect the staged UI and deploy the live path with a reversible switch. Leave the free audit option intact.

Fortis reference: https://docs.fortispay.com/developers/quick-start/hosted-payment-page#_storing_accounts
