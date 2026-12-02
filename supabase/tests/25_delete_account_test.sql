-- Deleting an account: everything that's only yours goes, including groups nobody else with an
-- account is in. Groups you share stay exactly as they were, with you as a name-only person.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

create schema tests;
grant usage on schema tests to public;
create function tests.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function tests.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  perform set_config('role', 'service_role', true);
end;
$$;
create function tests.as_owner() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'postgres', true);
end;
$$;
grant execute on all functions in schema tests to public;

-- Jeff signs up and joins the Apartment as Jeff, so Leo shares it with an account. Maya stays
-- name-only.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'jeff@example.com', '{"display_name": "Jeff"}');
update public.participants set user_id = 'aaaaaaaa-0000-0000-0000-000000000002'
where id = '33333333-3333-3333-3333-333333330002';

-- Leo's own lunch, in his Personal group.
insert into public.expenses (id, group_id, paid_by, merchant, expense_date, total_cents, category_id, created_by)
select '55555555-0000-0000-0000-000000000001', g.id, p.id, 'Chipotle', '2026-11-01', 1250,
  (select id from public.categories
   where user_id = '11111111-1111-1111-1111-111111111111' and name = 'Dining'),
  '11111111-1111-1111-1111-111111111111'
from public.groups g
join public.participants p on p.group_id = g.id
where g.created_by = '11111111-1111-1111-1111-111111111111' and g.is_personal;
insert into public.shares (expense_id, participant_id, amount_cents)
select '55555555-0000-0000-0000-000000000001', paid_by, 1250
from public.expenses where id = '55555555-0000-0000-0000-000000000001';

-- A trip with Sam, who has no account: Leo is the only account in it.
insert into public.groups (id, name, created_by)
values ('66666666-0000-0000-0000-000000000001', 'Trip', '11111111-1111-1111-1111-111111111111');
insert into public.participants (id, group_id, display_name, user_id, phone) values
  ('66666666-0000-0000-0000-00000000000a', '66666666-0000-0000-0000-000000000001', 'Leo',
   '11111111-1111-1111-1111-111111111111', null),
  ('66666666-0000-0000-0000-00000000000b', '66666666-0000-0000-0000-000000000001', 'Sam', null,
   '+16085550188');
-- Gas, entered wrong and then corrected: the first version is voided and replaced.
insert into public.expenses (id, group_id, paid_by, merchant, expense_date, total_cents, created_by, voided_at, voided_by)
values ('55555555-0000-0000-0000-000000000002', '66666666-0000-0000-0000-000000000001',
  '66666666-0000-0000-0000-00000000000a', 'Shell', '2026-11-02', 5000,
  '11111111-1111-1111-1111-111111111111', now(), '11111111-1111-1111-1111-111111111111');
insert into public.shares (expense_id, participant_id, amount_cents) values
  ('55555555-0000-0000-0000-000000000002', '66666666-0000-0000-0000-00000000000a', 2500),
  ('55555555-0000-0000-0000-000000000002', '66666666-0000-0000-0000-00000000000b', 2500);
insert into public.expenses (id, group_id, paid_by, merchant, expense_date, total_cents, created_by, replaces_expense_id)
values ('55555555-0000-0000-0000-000000000003', '66666666-0000-0000-0000-000000000001',
  '66666666-0000-0000-0000-00000000000a', 'Shell', '2026-11-02', 4000,
  '11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000002');
insert into public.expense_items (id, expense_id, name, amount_cents, kind, position)
values ('55555555-0000-0000-0000-0000000000f1', '55555555-0000-0000-0000-000000000003', 'Gas', 4000, 'item', 0);
insert into public.item_assignments (item_id, participant_id) values
  ('55555555-0000-0000-0000-0000000000f1', '66666666-0000-0000-0000-00000000000a'),
  ('55555555-0000-0000-0000-0000000000f1', '66666666-0000-0000-0000-00000000000b');
insert into public.shares (expense_id, participant_id, amount_cents) values
  ('55555555-0000-0000-0000-000000000003', '66666666-0000-0000-0000-00000000000a', 2000),
  ('55555555-0000-0000-0000-000000000003', '66666666-0000-0000-0000-00000000000b', 2000);
-- Sam paid half back, Leo forgave $5.00, and Sam's link, texts and note are all on record.
insert into public.payments (group_id, from_participant, to_participant, amount_cents, kind, status, method, recorded_by, decided_by, decided_at)
values ('66666666-0000-0000-0000-000000000001', '66666666-0000-0000-0000-00000000000b',
  '66666666-0000-0000-0000-00000000000a', 1000, 'payment', 'confirmed', 'venmo',
  '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', now());
insert into public.payments (group_id, from_participant, to_participant, amount_cents, kind, expense_id, status, recorded_by, decided_by, decided_at)
values ('66666666-0000-0000-0000-000000000001', '66666666-0000-0000-0000-00000000000b',
  '66666666-0000-0000-0000-00000000000a', 500, 'forgiveness', '55555555-0000-0000-0000-000000000003',
  'confirmed', '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', now());
insert into public.share_links (participant_id, requested_by, token_hash) values
  ('66666666-0000-0000-0000-00000000000b', '66666666-0000-0000-0000-00000000000a', 'hash-trip'),
  -- and one asking Maya to pay Leo, in the Apartment
  ('33333333-3333-3333-3333-333333330003', '33333333-3333-3333-3333-333333330001', 'hash-apartment');
insert into public.sms_consents (phone, participant_id, source)
values ('+16085550188', '66666666-0000-0000-0000-00000000000b', 'payment_page');
insert into public.outbound_messages (id, to_phone, body, status)
values ('77777777-0000-0000-0000-000000000001', '+16085550188', 'Spendly: you owe Leo $5.00', 'logged');
insert into public.reminders (group_id, debtor_id, creditor_id, amount_cents, channel, outbound_message_id)
values ('66666666-0000-0000-0000-000000000001', '66666666-0000-0000-0000-00000000000b',
  '66666666-0000-0000-0000-00000000000a', 500, 'text', '77777777-0000-0000-0000-000000000001');
insert into public.problem_reports (group_id, from_participant, to_participant, message)
values ('66666666-0000-0000-0000-000000000001', '66666666-0000-0000-0000-00000000000b',
  '66666666-0000-0000-0000-00000000000a', 'I only rode one way');
-- Leo invited Jeff to be Sam (not answered), and to be Maya in the Apartment (not answered).
insert into public.group_invites (participant_id, invited_user_id, invited_by) values
  ('66666666-0000-0000-0000-00000000000b', 'aaaaaaaa-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111');
insert into public.group_invites (id, participant_id, invited_user_id, invited_by) values
  ('88888888-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333330003',
   'aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111');

-- Photos in Leo's folder: one kept with the Costco expense (shared), one with the trip's gas,
-- one never saved.
insert into storage.objects (bucket_id, name) values
  ('receipts', '11111111-1111-1111-1111-111111111111/costco.jpg'),
  ('receipts', '11111111-1111-1111-1111-111111111111/gas.jpg'),
  ('receipts', '11111111-1111-1111-1111-111111111111/unsaved.jpg'),
  ('receipts', 'aaaaaaaa-0000-0000-0000-000000000002/jeffs.jpg');
insert into public.expense_receipts (expense_id, storage_path, attached_by) values
  ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111/costco.jpg',
   '11111111-1111-1111-1111-111111111111'),
  ('55555555-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111/gas.jpg',
   '11111111-1111-1111-1111-111111111111');

-- The rest of what's Leo's alone.
insert into public.budgets (user_id, category_id, month, amount_cents)
select user_id, id, '2026-11-01', 20000 from public.categories
where user_id = '11111111-1111-1111-1111-111111111111' and name = 'Dining';
insert into public.push_tokens (token, user_id)
values ('ExponentPushToken[leo]', '11111111-1111-1111-1111-111111111111');
insert into public.feedback (user_id, message)
values ('11111111-1111-1111-1111-111111111111', 'Love it');
insert into public.receipt_extractions (user_id, source, storage_path, status)
values ('11111111-1111-1111-1111-111111111111', 'photo',
  '11111111-1111-1111-1111-111111111111/unsaved.jpg', 'succeeded');
insert into public.verified_emails (user_id, email, verified_at)
values ('11111111-1111-1111-1111-111111111111', 'leo.personal@gmail.com', now());
-- Jeff filed his share of Costco under his own Groceries.
insert into public.share_categories (user_id, expense_id, category_id)
select user_id, '44444444-4444-4444-4444-444444444444', id from public.categories
where user_id = 'aaaaaaaa-0000-0000-0000-000000000002' and name = 'Groceries';

-- Who may delete an account --------------------------------------------------------------

select tests.as_user('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$select public.erase_account('11111111-1111-1111-1111-111111111111')$$, '42501', null,
  'Nobody can call erase_account from the app, not even for their own account'
);
select tests.as_service();
select throws_ok(
  $$select public.erase_account('99999999-9999-9999-9999-999999999999')$$, 'P0002',
  'Account not found', 'An account that doesn''t exist is refused'
);

-- Leo deletes his account ------------------------------------------------------------------

select set_eq(
  $$select unnest(public.erase_account('11111111-1111-1111-1111-111111111111'))$$,
  array['11111111-1111-1111-1111-111111111111/gas.jpg',
        '11111111-1111-1111-1111-111111111111/unsaved.jpg'],
  'The photos to delete: the trip''s and the unsaved one, not the one the Apartment still uses'
);
select tests.as_owner();

select is_empty(
  $$select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  'His profile is gone'
);
select is_empty(
  $$select 1 from public.groups where created_by = '11111111-1111-1111-1111-111111111111' and is_personal$$,
  'His Personal group is gone'
);
select is_empty(
  $$select 1 from public.expenses
    where id in ('55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000002',
                 '55555555-0000-0000-0000-000000000003')$$,
  'with his own lunch, and the trip''s expense and the version it replaced'
);
select is_empty(
  $$select 1 from public.groups where id = '66666666-0000-0000-0000-000000000001'
    union all select 1 from public.participants where group_id = '66666666-0000-0000-0000-000000000001'
    union all select 1 from public.payments where group_id = '66666666-0000-0000-0000-000000000001'
    union all select 1 from public.reminders where group_id = '66666666-0000-0000-0000-000000000001'
    union all select 1 from public.problem_reports where group_id = '66666666-0000-0000-0000-000000000001'
    union all select 1 from public.share_links where token_hash = 'hash-trip'
    union all select 1 from public.expense_items where id = '55555555-0000-0000-0000-0000000000f1'
    union all select 1 from public.item_assignments where item_id = '55555555-0000-0000-0000-0000000000f1'
    union all select 1 from public.shares where expense_id = '55555555-0000-0000-0000-000000000003'
    union all select 1 from public.expense_receipts where expense_id = '55555555-0000-0000-0000-000000000003'
    union all select 1 from public.group_invites where participant_id = '66666666-0000-0000-0000-00000000000b'$$,
  'The trip, which no other account was in, is gone with everything in it'
);
select results_eq(
  $$select participant_id is null, revoked_at is not null from public.sms_consents where phone = '+16085550188'$$,
  $$values (true, true)$$,
  'Sam''s consent to texts is kept as proof, withdrawn and no longer tied to anyone'
);
select isnt_empty(
  $$select 1 from public.outbound_messages where id = '77777777-0000-0000-0000-000000000001'$$,
  'and so is the record of the text Sam was sent'
);

select results_eq(
  $$select user_id is null, display_name from public.participants
    where id = '33333333-3333-3333-3333-333333330001'$$,
  $$values (true, 'Leo')$$,
  'In the Apartment, which Jeff is in, Leo stays as a name-only person'
);
select results_eq(
  $$select total_cents, voided_at is null, created_by from public.expenses
    where id = '44444444-4444-4444-4444-444444444444'$$,
  $$values (14000::bigint, true, '11111111-1111-1111-1111-111111111111'::uuid)$$,
  'The Costco expense is untouched'
);
select results_eq(
  $$select participant_id, amount_cents from public.shares
    where expense_id = '44444444-4444-4444-4444-444444444444' order by participant_id$$,
  $$values ('33333333-3333-3333-3333-333333330001'::uuid, 8300::bigint),
           ('33333333-3333-3333-3333-333333330002'::uuid, 1500::bigint),
           ('33333333-3333-3333-3333-333333330003'::uuid, 4200::bigint)$$,
  'and so are its shares: 8300, 1500 and 4200 still add up to 14000'
);
select is(
  (select count(*) from public.expense_items where expense_id = '44444444-4444-4444-4444-444444444444'),
  9::bigint, 'with all nine items'
);
select isnt_empty(
  $$select 1 from public.expense_receipts where expense_id = '44444444-4444-4444-4444-444444444444'$$,
  'and its photo'
);
select isnt_empty(
  $$select 1 from public.share_links where token_hash = 'hash-apartment' and revoked_at is not null$$,
  'The link asking Maya to pay Leo no longer works'
);
select results_eq(
  $$select status from public.group_invites where id = '88888888-0000-0000-0000-000000000001'$$,
  $$values ('cancelled')$$,
  'The invite Leo sent and nobody answered is cancelled'
);

select results_eq(
  $$select name from public.categories where user_id = '11111111-1111-1111-1111-111111111111'$$,
  $$values ('Groceries')$$,
  'Only the category the Costco expense is filed under is left of his categories'
);
select is_empty(
  $$select 1 from public.budgets where user_id = '11111111-1111-1111-1111-111111111111'
    union all select 1 from public.push_tokens where user_id = '11111111-1111-1111-1111-111111111111'
    union all select 1 from public.feedback where user_id = '11111111-1111-1111-1111-111111111111'
    union all select 1 from public.receipt_extractions where user_id = '11111111-1111-1111-1111-111111111111'
    union all select 1 from public.verified_emails where user_id = '11111111-1111-1111-1111-111111111111'
    union all select 1 from public.share_categories where user_id = '11111111-1111-1111-1111-111111111111'$$,
  'His budgets, push tokens, feedback, scans and addresses are gone'
);

-- Jeff's side of the Apartment is as it was.
select tests.as_user('aaaaaaaa-0000-0000-0000-000000000002');
select results_eq(
  $$select from_participant, to_participant, amount_cents from public.balances()
    where group_id = '22222222-2222-2222-2222-222222222222' order by amount_cents$$,
  $$values ('33333333-3333-3333-3333-333333330002'::uuid, '33333333-3333-3333-3333-333333330001'::uuid, 1500::bigint),
           ('33333333-3333-3333-3333-333333330003'::uuid, '33333333-3333-3333-3333-333333330001'::uuid, 4200::bigint)$$,
  'Jeff still sees who owes what: he owes Leo 1500 and Maya owes Leo 4200'
);
select is(
  (select count(*) from public.expenses where group_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint, 'and still reads the expense'
);
select is_empty(
  $$select 1 from public.share_categories where user_id <> 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  'How Jeff filed his share is still his'
);
select isnt_empty(
  $$select 1 from public.share_categories where expense_id = '44444444-4444-4444-4444-444444444444'$$,
  'and still there'
);

-- History stays append-only ---------------------------------------------------------------

select tests.as_owner();
select throws_ok(
  $$delete from public.expenses where id = '44444444-4444-4444-4444-444444444444'$$,
  '23001', 'expenses is append-only: delete is not allowed',
  'After an account is deleted, expenses still can''t be deleted, even by the table owner'
);
select throws_ok(
  $$delete from public.shares where expense_id = '44444444-4444-4444-4444-444444444444'$$,
  '23001', 'shares is append-only: delete is not allowed', 'nor shares'
);
select throws_ok(
  $$update public.shares set amount_cents = 0 where expense_id = '44444444-4444-4444-4444-444444444444'$$,
  '23001', 'shares is append-only: update is not allowed', 'nor changed'
);
select tests.as_service();
select throws_ok(
  $$delete from public.expenses where id = '44444444-4444-4444-4444-444444444444'$$, '42501', null,
  'Edge Functions can''t delete expenses directly'
);
select throws_ok(
  $$select private.erase_group('22222222-2222-2222-2222-222222222222')$$, '42501', null,
  'or erase a group themselves'
);

-- Running it again (the function's second step failed) is harmless.
select lives_ok(
  $$select public.erase_account('11111111-1111-1111-1111-111111111111')$$,
  'Deleting the same account again changes nothing'
);
select tests.as_owner();
select is(
  (select count(*) from public.expenses where group_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint, 'The Apartment is still there'
);

-- Supabase Auth's soft delete ---------------------------------------------------------------

-- It replaces the email with a hash and sets deleted_at, in one update.
select lives_ok(
  $$update auth.users set email = 'b1946ac92492d2347c6235b4d2611184', deleted_at = now()
    where id = '11111111-1111-1111-1111-111111111111'$$,
  'Supabase Auth can soft-delete the user'
);
select is_empty(
  $$select 1 from public.verified_emails where user_id = '11111111-1111-1111-1111-111111111111'$$,
  'which leaves it no addresses'
);

-- Jeff, the last account in the Apartment, deletes his too -----------------------------------

select tests.as_service();
select set_eq(
  $$select unnest(public.erase_account('aaaaaaaa-0000-0000-0000-000000000002'))$$,
  array['11111111-1111-1111-1111-111111111111/costco.jpg',
        'aaaaaaaa-0000-0000-0000-000000000002/jeffs.jpg'],
  'When the last account leaves, the Apartment''s photo goes too, even from Leo''s old folder'
);
select tests.as_owner();
select is_empty(
  $$select 1 from public.groups where id = '22222222-2222-2222-2222-222222222222'
    union all select 1 from public.expenses where id = '44444444-4444-4444-4444-444444444444'
    union all select 1 from public.participants where group_id = '22222222-2222-2222-2222-222222222222'$$,
  'and the Apartment with it: nobody is left to see it'
);
select is_empty(
  $$select 1 from public.categories
    where user_id in ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  'No category of either account is left'
);

select * from finish();
rollback;
