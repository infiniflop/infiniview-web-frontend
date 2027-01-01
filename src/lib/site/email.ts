/**
 * The form and API require nonempty dot-separated parts on both sides of @.
 * Dots inside a quoted mailbox name are literal. Delivery is the real validation.
 */
export const EMAIL_RE = /^(?!.*[<>,;\p{Cc}])(?:"[^\s@]+"|[^\s@.]+(?:\.[^\s@.]+)*)@[^\s@.]+(?:\.[^\s@.]+)+$/u;

export const WAITLIST_UNAVAILABLE = "Your email was not saved. The waitlist is unavailable.";
