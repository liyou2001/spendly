import { describe, expect, it } from 'vitest';

import {
  namesFromApple,
  namesFromMetadata,
  validateName,
  validateProfile,
  validateUsername,
} from './profile';

describe('validateUsername', () => {
  it('cleans up what was typed: a leading @, spaces and capitals', () => {
    expect(validateUsername('  @Jeff_K ')).toEqual({ ok: true, username: 'jeff_k' });
    expect(validateUsername('leo.kim2')).toEqual({ ok: true, username: 'leo.kim2' });
  });

  it('treats blank as nothing typed yet', () => {
    expect(validateUsername('  ')).toEqual({ ok: false, error: null });
    expect(validateUsername('@')).toEqual({ ok: false, error: null });
  });

  it('explains what is wrong, with the same rules as the database', () => {
    expect(validateUsername('jo')).toEqual({
      ok: false,
      error: 'Usernames are at least 3 characters.',
    });
    expect(validateUsername('a'.repeat(21))).toEqual({
      ok: false,
      error: 'Usernames are at most 20 characters.',
    });
    expect(validateUsername('jeff kim')).toEqual({
      ok: false,
      error: 'Use only letters, numbers, _ and .',
    });
    expect(validateUsername('jeff-k').ok).toBe(false);
    expect(validateUsername('a'.repeat(20)).ok).toBe(true);
  });
});

describe('validateProfile', () => {
  const form = {
    first_name: ' Leo ',
    last_name: 'Li',
    username: '@Leo',
    venmo_username: '@leo-k',
    paypal_username: 'paypal.me/leok',
    cashapp_tag: '$leok',
  };

  it('cleans every field, including the username', () => {
    expect(validateProfile(form)).toEqual({
      ok: true,
      values: {
        first_name: 'Leo',
        last_name: 'Li',
        username: 'leo',
        venmo_username: 'leo-k',
        paypal_username: 'leok',
        cashapp_tag: 'leok',
      },
    });
  });

  it('requires a username', () => {
    expect(validateProfile({ ...form, username: '' })).toEqual({
      ok: false,
      errors: { username: 'Choose a username.' },
    });
  });
});

describe('validateName', () => {
  it('trims both names', () => {
    expect(validateName(' Leo ', ' Li ')).toEqual({ ok: true, first: 'Leo', last: 'Li' });
  });

  it('requires both, up to 40 characters each, like the database', () => {
    expect(validateName('', '')).toEqual({
      ok: false,
      errors: { first_name: 'Enter your first name.', last_name: 'Enter your last name.' },
    });
    expect(validateName('Leo', 'L'.repeat(41))).toEqual({
      ok: false,
      errors: { last_name: 'Keep it to 40 characters.' },
    });
    expect(validateName('Leo', 'L'.repeat(40)).ok).toBe(true);
  });
});

describe('namesFromMetadata', () => {
  it('takes the given and family name Google shares', () => {
    expect(
      namesFromMetadata({ given_name: 'Leo', family_name: 'Li', full_name: 'Leo Li' }),
    ).toEqual({
      first: 'Leo',
      last: 'Li',
    });
  });

  it('otherwise splits the full name at the first space', () => {
    expect(namesFromMetadata({ full_name: ' Maya  van der Berg ' })).toEqual({
      first: 'Maya',
      last: 'van der Berg',
    });
    expect(namesFromMetadata({ name: 'Jeff' })).toEqual({ first: 'Jeff', last: '' });
  });

  it('is blank for email sign-ups, which share no name', () => {
    expect(namesFromMetadata({})).toEqual({ first: '', last: '' });
    expect(namesFromMetadata(undefined)).toEqual({ first: '', last: '' });
  });
});

describe('namesFromApple', () => {
  it('takes the given and family name Apple shares the first time', () => {
    expect(namesFromApple({ givenName: ' Leo ', familyName: 'Li' })).toEqual({
      first: 'Leo',
      last: 'Li',
    });
  });

  it('is blank on later sign-ins, when Apple shares no name', () => {
    expect(namesFromApple(null)).toEqual({ first: '', last: '' });
    expect(namesFromApple({ givenName: null, familyName: null })).toEqual({ first: '', last: '' });
  });
});
