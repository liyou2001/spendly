-- Deleting your account (Me → Delete account, through the delete-account Edge Function).
--
-- What goes: everything that's only yours. Your profile, categories, budgets, addresses, scans,
-- drafts, push tokens and feedback, and every group nobody else with an account is in (Personal,
-- quick splits, and groups of name-only people), with all its expenses and payments.
--
-- What stays: groups you share with someone who has an account. Their ledger needs your side of
-- it, so the expenses stay exactly as they are (Rule 2) and you stay in the group as a name-only
-- person, like someone who never signed up.
--
-- The auth.users row stays too, emptied by Supabase Auth's soft delete (the email and identities
-- are hashed, the sessions removed), because ledger rows that stay still point at it
-- (created_by, recorded_by). The same email can sign up again and gets a new account.

-- Supabase Auth's soft delete replaces the email with a hash, which isn't an address:
-- re-adding it as the sign-in address failed the check on verified_emails, and the delete
-- with it. A deleted account has no addresses.
create or replace function private.sync_sign_in_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    delete from public.verified_emails where user_id = new.id;
    return new;
  end if;
  -- A changed sign-in email: the old one becomes an ordinary address you can remove.
  update public.verified_emails set is_sign_in = false
  where user_id = new.id and is_sign_in and email <> lower(coalesce(new.email, ''));
  if new.email is not null then
    begin
      insert into public.verified_emails (user_id, email, verified_at, is_sign_in)
      values (new.id, lower(new.email), now(), true)
      on conflict (user_id, email) do update
        set verified_at = coalesce(public.verified_emails.verified_at, now()), is_sign_in = true;
    exception when unique_violation then
      -- Someone else already verified this address; signing up must still work.
      null;
    end;
  end if;
  return new;
end;
$$;

-- Rule 2 has one door: erasing a whole group nobody else is in. private.erase_group opens it
-- for its own deletes and closes it again; updates and truncates stay forbidden. The app's roles
-- still have no DELETE grant on these tables, so the door is no use to them.
create or replace function private.forbid_ledger_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('spendly.erasing_group', true) = 'on' then
    return old;
  end if;
  raise exception '% is append-only: % is not allowed', tg_table_name, lower(tg_op)
    using errcode = 'restrict_violation';
end;
$$;

-- A consent row is the proof someone agreed to texts (Rule 8), so it outlives the person's
-- place in a group: when their group is erased it's withdrawn and kept without them.
alter table public.sms_consents drop constraint sms_consents_check;
alter table public.sms_consents add constraint sms_consents_check
  check (participant_id is not null or user_id is not null or revoked_at is not null);

-- Removes a group and everything in it. Only for a group whose last account is being deleted.
create function private.erase_group(p_group_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  delete from public.reminders where group_id = p_group_id;
  delete from public.problem_reports where group_id = p_group_id;
  delete from public.share_links l using public.participants p
    where p.group_id = p_group_id and p.id in (l.participant_id, l.requested_by);
  update public.sms_consents c
    set participant_id = null, revoked_at = coalesce(c.revoked_at, now())
    from public.participants p
    where p.group_id = p_group_id and c.participant_id = p.id;
  delete from public.group_invites i using public.participants p
    where p.group_id = p_group_id and i.participant_id = p.id;
  delete from public.share_categories f using public.expenses e
    where e.group_id = p_group_id and f.expense_id = e.id;

  perform set_config('spendly.erasing_group', 'on', true);
  delete from public.expense_receipts r using public.expenses e
    where e.group_id = p_group_id and r.expense_id = e.id;
  delete from public.payments where group_id = p_group_id;
  delete from public.item_assignments a using public.expense_items i, public.expenses e
    where e.group_id = p_group_id and i.expense_id = e.id and a.item_id = i.id;
  delete from public.shares s using public.expenses e
    where e.group_id = p_group_id and s.expense_id = e.id;
  delete from public.expense_items i using public.expenses e
    where e.group_id = p_group_id and i.expense_id = e.id;
  -- One statement, so an expense and the one it replaced go together.
  delete from public.expenses where group_id = p_group_id;
  perform set_config('spendly.erasing_group', 'off', true);

  delete from public.participants where group_id = p_group_id;
  delete from public.groups where id = p_group_id;
end;
$$;

-- For the delete-account Edge Function: erases an account's data and returns the receipt photos
-- to delete from Storage (Storage refuses deletes through SQL). The function then soft-deletes
-- the auth user. Safe to run again if that second step failed.
create function public.erase_account(p_user_id uuid)
returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  own_groups uuid[];
  photos text[];
  erased uuid;
begin
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Account not found' using errcode = 'no_data_found';
  end if;

  -- Nobody joins or leaves these groups while we decide which are theirs alone.
  perform 1 from public.participants
    where group_id in (select group_id from public.participants where user_id = p_user_id)
    order by id
    for update;

  select coalesce(array_agg(mine.group_id), '{}') into own_groups
  from public.participants mine
  where mine.user_id = p_user_id
    and not exists (
      select 1 from public.participants other
      where other.group_id = mine.group_id
        and other.user_id is not null
        and other.user_id <> p_user_id
    );

  -- Photos kept with expenses in those groups, and everything in their folder, except a photo
  -- an expense in a group that stays still uses.
  select coalesce(array_agg(o.name), '{}') into photos
  from storage.objects o
  where o.bucket_id = 'receipts'
    and (
      o.name like p_user_id::text || '/%'
      or exists (
        select 1 from public.expense_receipts r
        join public.expenses e on e.id = r.expense_id
        where r.storage_path = o.name and e.group_id = any (own_groups)
      )
    )
    and not exists (
      select 1 from public.expense_receipts r
      join public.expenses e on e.id = r.expense_id
      where r.storage_path = o.name and e.group_id <> all (own_groups)
    );

  foreach erased in array own_groups loop
    perform private.erase_group(erased);
  end loop;

  -- In the groups that stay they become a name-only person: no reminders by text, no payment
  -- links asking for them (those show their payment usernames), no invites waiting on them.
  update public.sms_consents c
    set revoked_at = now()
    where c.revoked_at is null
      and (c.user_id = p_user_id
        or c.participant_id in (select id from public.participants where user_id = p_user_id));
  update public.share_links l
    set revoked_at = now()
    where l.revoked_at is null
      and l.requested_by in (select id from public.participants where user_id = p_user_id);
  update public.group_invites
    set status = 'cancelled', decided_at = now()
    where invited_by = p_user_id and status = 'pending';
  delete from public.group_invites where invited_user_id = p_user_id;
  update public.participants set user_id = null where user_id = p_user_id;

  -- Everything that was only theirs.
  delete from public.push_tokens where user_id = p_user_id;
  delete from public.forwarding_codes where user_id = p_user_id;
  delete from public.receipt_drafts where user_id = p_user_id;
  delete from public.inbound_emails where user_id = p_user_id;
  delete from public.receipt_extractions where user_id = p_user_id;
  delete from private.email_codes where user_id = p_user_id;
  delete from public.verified_emails where user_id = p_user_id;
  delete from public.feedback where user_id = p_user_id;
  delete from public.share_categories where user_id = p_user_id;
  delete from public.budgets where user_id = p_user_id;
  delete from public.profiles where id = p_user_id;
  -- A category an expense that stays was filed under can't go (the expense can't change); it's
  -- only a name, and nobody can read it any more. It goes when that expense's group does, which
  -- is why this also sweeps categories left by accounts deleted earlier.
  delete from public.categories c
    where not exists (select 1 from public.profiles owner where owner.id = c.user_id)
      and not exists (select 1 from public.expenses e where e.category_id = c.id)
      and not exists (select 1 from public.shares s where s.category_override_id = c.id);

  return photos;
end;
$$;

revoke execute on function public.erase_account(uuid) from public, anon, authenticated;
-- Only the delete-account Edge Function calls this.
grant execute on function public.erase_account(uuid) to service_role;
revoke execute on all functions in schema private from public, anon;
