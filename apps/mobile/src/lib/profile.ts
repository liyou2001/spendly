import type { Tables } from '@spendly/db';

/**
 * The profile columns a user can edit: the payment ones directly, the names through
 * set_my_name() (which also sets the name people see, "First Last").
 */
export type ProfileFields = Pick<
  Tables<'profiles'>,
  'first_name' | 'last_name' | 'username' | 'venmo_username' | 'paypal_username' | 'cashapp_tag'
>;

export type ProfileForm = Record<keyof ProfileFields, string>;
export type ProfileErrors = Partial<Record<keyof ProfileFields, string>>;

export const profileColumns =
  'first_name, last_name, username, venmo_username, paypal_username, cashapp_tag';

export function toForm(profile: ProfileFields): ProfileForm {
  return {
    first_name: profile.first_name ?? '',
    last_name: profile.last_name ?? '',
    username: profile.username,
    venmo_username: profile.venmo_username ?? '',
    paypal_username: profile.paypal_username ?? '',
    cashapp_tag: profile.cashapp_tag ?? '',
  };
}

// Same formats as the check constraints on public.profiles, so mistakes are explained here
// instead of coming back as a database error.
const VENMO = /^[A-Za-z0-9_-]{1,30}$/;
const PAYPAL = /^[A-Za-z0-9]{1,20}$/;
const CASHTAG = /^[A-Za-z][A-Za-z0-9]{0,19}$/;
const USERNAME = /^[a-z0-9_.]{3,20}$/;

/**
 * A first and last name to start the welcome screen with, from what Google shared (given and
 * family name, or else the full name split at the first space). Blank when there's nothing.
 */
export function namesFromMetadata(metadata: Record<string, unknown> | undefined): {
  first: string;
  last: string;
} {
  const text = (key: string) => {
    const value = metadata?.[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const first = text('given_name');
  const last = text('family_name');
  if (first || last) return { first, last };
  const [head = '', ...rest] = (text('full_name') || text('name')).split(/\s+/);
  return { first: head, last: rest.join(' ') };
}

/** A first and last name from what Apple shared at sign-in (only the first time). */
export function namesFromApple(
  fullName: { givenName?: string | null; familyName?: string | null } | null | undefined,
): { first: string; last: string } {
  return {
    first: fullName?.givenName?.trim() ?? '',
    last: fullName?.familyName?.trim() ?? '',
  };
}

/** First and last name, trimmed and checked the way set_my_name() checks them. */
export function validateName(
  first: string,
  last: string,
):
  | { ok: true; first: string; last: string }
  | { ok: false; errors: { first_name?: string; last_name?: string } } {
  const errors: { first_name?: string; last_name?: string } = {};
  const firstName = first.trim();
  const lastName = last.trim();
  // Count characters the way Postgres does (code points), not UTF-16 units.
  if (!firstName) errors.first_name = 'Enter your first name.';
  else if (Array.from(firstName).length > 40) errors.first_name = 'Keep it to 40 characters.';
  if (!lastName) errors.last_name = 'Enter your last name.';
  else if (Array.from(lastName).length > 40) errors.last_name = 'Keep it to 40 characters.';
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, first: firstName, last: lastName };
}

/**
 * A Spendly username as typed ("@Jeff_K ") cleaned up and checked: lowercase, no "@", and
 * 3–20 letters, numbers, "_" or ".". Blank means nothing was typed.
 */
export function validateUsername(
  input: string,
): { ok: true; username: string } | { ok: false; error: string | null } {
  const username = input.trim().replace(/^@/, '').toLowerCase();
  if (!username) return { ok: false, error: null };
  if (username.length < 3) return { ok: false, error: 'Usernames are at least 3 characters.' };
  if (username.length > 20) return { ok: false, error: 'Usernames are at most 20 characters.' };
  if (!USERNAME.test(username)) {
    return { ok: false, error: 'Use only letters, numbers, _ and .' };
  }
  return { ok: true, username };
}

/**
 * Cleans up what was typed and checks it. People often paste "@name", "paypal.me/name" or
 * "$tag", so those prefixes are dropped. Blank payment fields become null. Cashtags are
 * stored without the "$".
 */
export function validateProfile(
  form: ProfileForm,
): { ok: true; values: ProfileFields } | { ok: false; errors: ProfileErrors } {
  const name = validateName(form.first_name, form.last_name);
  const venmo = form.venmo_username.trim().replace(/^@/, '');
  const paypal = form.paypal_username
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?paypal\.me\//i, '')
    .replace(/^@/, '');
  const cashtag = form.cashapp_tag.trim().replace(/^\$/, '');

  const errors: ProfileErrors = name.ok ? {} : { ...name.errors };
  const username = validateUsername(form.username);
  if (!username.ok) errors.username = username.error ?? 'Choose a username.';
  if (venmo && !VENMO.test(venmo)) {
    errors.venmo_username = 'Venmo usernames are up to 30 letters, numbers, - or _.';
  }
  if (paypal && !PAYPAL.test(paypal)) {
    errors.paypal_username = 'PayPal.Me usernames are up to 20 letters and numbers.';
  }
  if (cashtag && !CASHTAG.test(cashtag)) {
    errors.cashapp_tag = 'Cashtags start with a letter and have up to 20 letters and numbers.';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    values: {
      first_name: name.ok ? name.first : '',
      last_name: name.ok ? name.last : '',
      username: username.ok ? username.username : '',
      venmo_username: venmo || null,
      paypal_username: paypal || null,
      cashapp_tag: cashtag || null,
    },
  };
}
