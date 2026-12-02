// delete-account: Me → Delete account. Signed in only, and only ever your own account.
// Erases what's only yours (erase_account), deletes the receipt photos that went with it, then
// soft-deletes the auth user: Supabase Auth hashes the email and identities and removes every
// session, and keeps the row because expenses that stay in shared groups still point at it.
// If a later step fails, calling it again finishes the job.
import { adminClient, withinLimit } from '../_shared/admin.ts';
import { corsHeaders, fail, json, TOO_MANY } from '../_shared/http.ts';

const BATCH = 100;
const FAILED = 'Couldn’t delete your account. Try again.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail(405, 'Use POST');

  const admin = adminClient();
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: auth } = await admin.auth.getUser(jwt);
  if (!auth.user) return fail(401, 'Sign in first.');
  const userId = auth.user.id;
  if (!(await withinLimit(admin, `delete-account:${userId}`, 5, 3600))) return fail(429, TOO_MANY);

  const { data, error } = await admin.rpc('erase_account', { p_user_id: userId });
  if (error) {
    console.error('erase_account failed', error);
    return fail(500, FAILED);
  }

  // A photo that survives this is still deleted by clean-receipts within a day: no expense
  // uses it any more.
  const photos = (data ?? []) as string[];
  for (let i = 0; i < photos.length; i += BATCH) {
    const { error: removeError } = await admin.storage
      .from('receipts')
      .remove(photos.slice(i, i + BATCH));
    if (removeError) console.error('Couldn’t delete photos', removeError);
  }

  const { error: authError } = await admin.auth.admin.deleteUser(userId, true);
  if (authError) {
    console.error('Soft delete failed', authError);
    return fail(500, FAILED);
  }
  return json({ deleted: true });
});
