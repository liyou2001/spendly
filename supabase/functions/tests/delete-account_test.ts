// delete-account removes an account for good (npm run test:functions). Each test makes its own
// throwaway account, so the seed's Leo is never touched.
import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1.0.13';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { requireEnv } from '../_shared/admin.ts';

const API_URL = requireEnv('API_URL');
const network = { sanitizeOps: false, sanitizeResources: false };
const PASSWORD = 'password123';

const admin = () =>
  createClient(API_URL, requireEnv('SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const visitor = () =>
  createClient(API_URL, requireEnv('ANON_KEY'), { auth: { persistSession: false } });

const deleteAccount = (token?: string) =>
  fetch(`${API_URL}/functions/v1/delete-account`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? requireEnv('ANON_KEY')}`,
    },
    body: '{}',
  });

/** A new account, signed in. */
async function signUp(email: string) {
  const { data: created, error } = await admin().auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error || !created.user) throw error ?? new Error('No user');
  const client = visitor();
  const { data, error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError || !data.session) throw signInError ?? new Error('No session');
  return { client, id: created.user.id, token: data.session.access_token };
}

Deno.test('Signed out, there is no account to delete', network, async () => {
  const response = await deleteAccount();
  await response.body?.cancel();
  assertEquals(response.status, 401);
});

Deno.test('Deleting an account removes its data, photos and sign-in', network, async () => {
  const email = `delete-${crypto.randomUUID()}@example.com`;
  const sam = await signUp(email);
  const service = admin();
  const photo = `${sam.id}/${crypto.randomUUID()}.jpg`;
  // The smallest valid JPEG isn't needed: Storage only checks the declared type.
  const { error: uploadError } = await service.storage
    .from('receipts')
    .upload(photo, new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { contentType: 'image/jpeg' });
  if (uploadError) throw uploadError;
  // A group with someone who has no account, and an expense in it.
  const { data: groupId, error: groupError } = await sam.client.rpc('create_group', {
    p_name: 'Trip',
    p_people: [{ display_name: 'Riley' }],
  });
  if (groupError) throw groupError;

  const response = await deleteAccount(sam.token);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { deleted: true });

  const gone = async (table: string, column: string, value: string) => {
    const { data, error } = await service.from(table).select(column).eq(column, value);
    if (error) throw error;
    assertEquals(data, [], `${table} still has rows`);
  };
  await gone('profiles', 'id', sam.id);
  await gone('categories', 'user_id', sam.id);
  await gone('verified_emails', 'user_id', sam.id);
  await gone('groups', 'created_by', sam.id);
  await gone('participants', 'group_id', groupId as string);
  assert((await service.storage.from('receipts').download(photo)).error, 'The photo is deleted');

  // The old sign-in is dead: the password, and the token it already had.
  const { error: oldSignIn } = await visitor().auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  assert(oldSignIn, 'The deleted account can’t sign in');
  const again = await deleteAccount(sam.token);
  await again.body?.cancel();
  assertEquals(again.status, 401);

  // The same email starts over as a new account.
  const fresh = await signUp(email);
  try {
    assertNotEquals(fresh.id, sam.id);
    const { data: profile } = await service.from('profiles').select('id').eq('id', fresh.id);
    assertEquals(profile?.length, 1);
  } finally {
    const cleanup = await deleteAccount(fresh.token);
    await cleanup.body?.cancel();
  }
});

Deno.test('A group shared with another account outlives a deleted member', network, async () => {
  const service = admin();
  const leaver = await signUp(`leaver-${crypto.randomUUID()}@example.com`);
  const stayer = await signUp(`stayer-${crypto.randomUUID()}@example.com`);
  try {
    const { data: groupId, error: groupError } = await stayer.client.rpc('create_group', {
      p_name: 'Apartment',
      p_people: [{ display_name: 'Leaver' }],
    });
    if (groupError) throw groupError;
    // The leaver joins as the name-only person the stayer added.
    const { data: people, error: peopleError } = await service
      .from('participants')
      .select('id, user_id')
      .eq('group_id', groupId as string);
    if (peopleError) throw peopleError;
    const seat = people.find((p) => p.user_id === null);
    if (!seat) throw new Error('No name-only person');
    const { error: joinError } = await service
      .from('participants')
      .update({ user_id: leaver.id })
      .eq('id', seat.id);
    if (joinError) throw joinError;

    const response = await deleteAccount(leaver.token);
    await response.body?.cancel();
    assertEquals(response.status, 200);

    const { data: after } = await service
      .from('participants')
      .select('id, user_id, display_name')
      .eq('group_id', groupId as string)
      .order('created_at');
    assertEquals(after?.length, 2, 'Both people are still in the group');
    assertEquals(after?.find((p) => p.id === seat.id)?.user_id, null);
    assertEquals(after?.find((p) => p.id === seat.id)?.display_name, 'Leaver');
    // The one who stayed still reads the group.
    const { data: groups } = await stayer.client.from('groups').select('id').eq('id', groupId);
    assertEquals(groups?.length, 1);
  } finally {
    const cleanup = await deleteAccount(stayer.token);
    await cleanup.body?.cancel();
  }
});
