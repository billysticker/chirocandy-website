/**
 * Contact-linked priority deposit domain service. This module has no public route
 * and no side effects until called with trusted server-side adapters.
 */
export const TERMS_VERSION = 'priority-deposit-card-save-v1';
export const DEPOSIT_CENTS = 50000;
const NAME = '$500 Priority Deposit';
const APPROVAL = '/grok-patients/deposit/audit/';
const DECLINE = '/grok-patients/deposit/declined/';
const HELP = 'We couldn’t securely match this billing email. Please contact ChiroCandy before paying.';
const emailKey = (email) => typeof email === 'string' ? email.trim().toLowerCase() : '';
const text = (value) => typeof value === 'string' ? value.trim() : '';
const valid = (value, max) => value.length > 0 && value.length <= max && !/[\x00-\x1f\x7f]/.test(value);
function isTrustedCheckout(raw, origin) {
  try {
    const url = new URL(raw);
    return url.origin === origin && url.protocol === 'https:' && !url.username && !url.password &&
      url.pathname === '/hostedpaymentpage';
  } catch { return false; }
}
export function createDepositService({ sessions, attempts, fortis, merchantLocation, hostedOrigin, enabled = false }) {
  return {
    async checkout({ sessionKey, saveCard, consentVersion, firstName, lastName, practice }) {
      if (!enabled) return { status: 'unavailable' };
      const session = await sessions.verified(sessionKey);
      if (!session || session.expiresAt <= Date.now() ||
          !['existing','new'].includes(session.kind)) return { status: 'verify-email' };
      const email = emailKey(session.email);
      if (!valid(email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: 'verify-email' };
      if (typeof saveCard !== 'boolean' || (saveCard && consentVersion !== TERMS_VERSION)) return { status: 'consent-required' };

      // Adapter guarantees one open checkout per merchant + verified email and an atomic
      // reservation across devices/retries. It must never retry an uncertain gateway write.
      return attempts.withOpenCheckout({ merchantLocation, email, sessionId: session.id, saveCard }, async (attempt) => {
        const listed = await fortis.findContacts({ email, locationId: merchantLocation });
        if (!listed.complete) return { status: 'needs-review', message: HELP };
        const exact = listed.contacts.filter((contact) =>
          contact.locationId === merchantLocation && emailKey(contact.email) === email);
        if (exact.length > 1 || (exact.length === 0 && session.kind === 'existing')) {
          return { status: 'needs-review', message: HELP };
        }
        let contact = exact[0];
        if (!contact) {
          const names = [text(firstName), text(lastName), text(practice)];
          if (!valid(names[0], 60) || !valid(names[1], 60) || !valid(names[2], 100)) return { status: 'details-required' };
          contact = await fortis.createContact({ locationId: merchantLocation, email,
            firstName: names[0], lastName: names[1], practice: names[2], externalId: attempt.contactExternalId });
        }
        if (!contact?.id || contact.locationId !== merchantLocation || emailKey(contact.email) !== email) {
          return { status: 'needs-review', message: HELP };
        }
        // Persist contact, consent, and check-out correlation before any checkout URL is issued.
        await attempt.bind({ contactId: contact.id, saveCard,
          consentVersion: saveCard ? TERMS_VERSION : null, approvedForLaterCharges: false });
        const url = await fortis.issueHostedCheckout({ locationId: merchantLocation, contactId: contact.id,
          transactionReference: attempt.reference, amountCents: DEPOSIT_CENTS, currency: 'USD',
          description: NAME, saveCard, approvalPath: APPROVAL, declinePath: DECLINE });
        if (!isTrustedCheckout(url, hostedOrigin)) return { status: 'unavailable' };
        return { status: 'ready', url };
      });
    },
    async reconcile(attempt) {
      const record = await fortis.findDeposit({ locationId: merchantLocation, reference: attempt.reference });
      if (!record || record.locationId !== merchantLocation || record.contactId !== attempt.contactId ||
          record.reference !== attempt.reference || record.amountCents !== DEPOSIT_CENTS ||
          record.currency !== 'USD' || record.kind !== 'sale' || record.status !== 'approved') {
        return { status: 'unconfirmed', cardSaved: false };
      }
      if (!attempt.saveCard) return { status: 'deposit-paid', cardSaved: false };
      const saved = record.vaultId && await fortis.vaultBelongsTo({ vaultId: record.vaultId,
        contactId: attempt.contactId, locationId: merchantLocation });
      return { status: 'deposit-paid', cardSaved: Boolean(saved) };
    }
  };
}
