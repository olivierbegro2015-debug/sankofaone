# Sankofa One module notes
- Multi-signer signing uses signature_requests/signature_signers; signers sign through personal random links (only SHA-256 hashes stored) via public server functions in src/one/signing.functions.ts, in the order enforced by src/one/signingFlow.ts, each signature appending a certificate to a new immutable PDF version. Why: external co-signers need no account while order and evidence stay server-enforced.
- Expert appointments: rules in appointments.ts; partners accept only matching country/profession. Why: verified local experts.
- Booking fees (appointments, marketplace orders) are computed in the prepare_booking_payment DB function from server-stored fees; a payments trigger marks targets paid. Rules: marketplace.ts, payments.ts bookingFee.
