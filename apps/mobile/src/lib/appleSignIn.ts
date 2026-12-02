import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { namesFromApple } from './profile';
import { supabase } from './supabase';

// Sign in with Apple, on iPhones: iOS shows its own sheet and hands back a signed identity
// token, which Supabase Auth checks and turns into a session. Supabase links it to an existing
// account with the same email, as it does for Google. The App Store requires it of any app that
// offers Google.

export const APPLE_FAILED = 'Couldn’t sign in with Apple. Try again, or use an email code.';

/** iPhones only. Android and the web would need Apple's web sign-in, which isn't set up. */
export const appleSignInOffered = Platform.OS === 'ios';

// Apple shares the name once, the first time someone signs in to the app, and it arrives before
// the session does. Kept here so the welcome screen can start with it.
let sharedName: { first: string; last: string } = { first: '', last: '' };

/** The name Apple shared at this sign-in, or blanks. */
export function appleSharedName(): { first: string; last: string } {
  return sharedName;
}

/**
 * Starts Sign in with Apple. On success the session listener shows the app. Resolves with a
 * message to show, or null (signed in, or they closed Apple's sheet).
 */
export async function signInWithApple(): Promise<string | null> {
  try {
    // Apple puts the hash in the token; Supabase hashes the original and compares, so a token
    // can't be replayed with a different sign-in.
    const nonce = Crypto.randomUUID() + Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) return APPLE_FAILED;

    sharedName = namesFromApple(credential.fullName);
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce,
    });
    if (error) {
      // Our own refusal (the sign-up hook) is written for people; Supabase's errors aren't.
      return error.message.includes('Spendly') ? error.message : APPLE_FAILED;
    }
    // Saved on the account too, in case the app closes before the welcome screen is done:
    // Apple won't share the name again.
    if (sharedName.first || sharedName.last) {
      void supabase.auth.updateUser({
        data: { given_name: sharedName.first, family_name: sharedName.last },
      });
    }
    return null;
  } catch (e) {
    // They closed Apple's sheet: nothing to show.
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    return APPLE_FAILED;
  }
}
