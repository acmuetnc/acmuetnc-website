-- ACM Student Chapter — UET New Campus
-- Rigid, general payment-channel, registration-source, and discount accounting
-- columns + CHECK invariants on public.event_registrations.

-- 1. Add structured audit & accounting columns (nullable first so backfill runs cleanly)
alter table public.event_registrations
  add column if not exists registration_source text,
  add column if not exists payment_method text,
  add column if not exists original_fee_pkr integer,
  add column if not exists discount_pkr integer,
  add column if not exists discount_type text,
  add column if not exists coupon_code text,
  add column if not exists created_by text;

-- 2. Backfill existing rows accurately from live signals & site_configs base fees
with tournament_fees as (
  select
    t->>'id' as event_id,
    coalesce((t->>'feePkr')::integer, 0) as base_fee_pkr
  from public.site_configs sc,
       lateral jsonb_array_elements(coalesce(sc.data->'tournaments', '[]'::jsonb)) as t
  where sc.key = 'gamathon'
),
parsed as (
  select
    er.id,
    er.fee_pkr,
    er.payment_status,
    er.proof_storage_path,
    er.jazzcash_tid,
    er.jazzcash_sender,
    er.verified_by,
    er.verified_at,
    er.submitted_at,
    er.admin_notes,
    coalesce(tf.base_fee_pkr, er.fee_pkr) as catalog_fee_pkr,
    upper(
      nullif(
        (regexp_match(coalesce(er.admin_notes, ''), '\[COUPON:([A-Za-z0-9_-]+)'))[1],
        ''
      )
    ) as parsed_coupon_code,
    coalesce(
      (regexp_match(coalesce(er.admin_notes, ''), '\[COUPON:[A-Za-z0-9_-]+\s+-(\d+)\s+PKR\]'))[1]::integer,
      0
    ) as parsed_coupon_discount,
    (
      er.proof_storage_path is null
      and (
        upper(coalesce(er.jazzcash_tid, '')) like 'CASH%'
        or lower(coalesce(er.jazzcash_sender, '')) like 'cash desk%'
        or (er.verified_by is not null and er.verified_at = er.submitted_at)
      )
    ) as is_admin_manual
  from public.event_registrations er
  left join tournament_fees tf on tf.event_id = er.event_id
)
update public.event_registrations er
set
  registration_source = case
    when p.is_admin_manual then 'ADMIN_MANUAL'
    else 'ONLINE'
  end,
  created_by = case
    when p.is_admin_manual then coalesce(nullif(btrim(p.verified_by), ''), 'admin@acmuetnc.tech')
    else null
  end,
  payment_method = case
    when p.is_admin_manual and p.fee_pkr > 0 then 'CASH'
    when p.is_admin_manual and p.fee_pkr = 0 and p.catalog_fee_pkr > 0 and p.parsed_coupon_code is null then 'COMPED'
    when p.fee_pkr = 0 then 'FREE'
    else 'ONLINE_TRANSFER'
  end,
  original_fee_pkr = case
    when p.parsed_coupon_code is not null then p.fee_pkr + p.parsed_coupon_discount
    when p.is_admin_manual and p.catalog_fee_pkr > p.fee_pkr then p.catalog_fee_pkr
    else p.fee_pkr
  end,
  discount_pkr = case
    when p.parsed_coupon_code is not null then p.parsed_coupon_discount
    when p.is_admin_manual and p.catalog_fee_pkr > p.fee_pkr then p.catalog_fee_pkr - p.fee_pkr
    else 0
  end,
  coupon_code = p.parsed_coupon_code,
  discount_type = case
    when p.parsed_coupon_code is not null and p.is_admin_manual and (p.catalog_fee_pkr - p.parsed_coupon_discount) > p.fee_pkr then 'COUPON_AND_OVERRIDE'
    when p.parsed_coupon_code is not null and p.parsed_coupon_discount > 0 then 'COUPON'
    when p.is_admin_manual and p.catalog_fee_pkr > p.fee_pkr then 'MANUAL_OVERRIDE'
    else 'NONE'
  end
from parsed p
where er.id = p.id
  and (
    er.registration_source is null
    or er.payment_method is null
    or er.original_fee_pkr is null
    or er.discount_pkr is null
    or er.discount_type is null
  );

-- 3. Enforce NOT NULL defaults
alter table public.event_registrations
  alter column registration_source set default 'ONLINE',
  alter column registration_source set not null,
  alter column payment_method set default 'ONLINE_TRANSFER',
  alter column payment_method set not null,
  alter column original_fee_pkr set default 0,
  alter column original_fee_pkr set not null,
  alter column discount_pkr set default 0,
  alter column discount_pkr set not null,
  alter column discount_type set default 'NONE',
  alter column discount_type set not null;

-- 4. Enforce rigid domain & accounting CHECK constraints
alter table public.event_registrations
  drop constraint if exists event_registrations_registration_source_check,
  drop constraint if exists event_registrations_payment_method_check,
  drop constraint if exists event_registrations_discount_type_check,
  drop constraint if exists event_registrations_original_fee_nonneg_check,
  drop constraint if exists event_registrations_discount_nonneg_check,
  drop constraint if exists event_registrations_fee_math_check,
  drop constraint if exists event_registrations_source_actor_check,
  drop constraint if exists event_registrations_payment_method_consistency_check,
  drop constraint if exists event_registrations_discount_consistency_check,
  drop constraint if exists event_registrations_coupon_code_format_check;

alter table public.event_registrations
  add constraint event_registrations_registration_source_check
    check (registration_source in ('ONLINE', 'ADMIN_MANUAL')),
  add constraint event_registrations_payment_method_check
    check (payment_method in ('ONLINE_TRANSFER', 'CASH', 'FREE', 'COMPED')),
  add constraint event_registrations_discount_type_check
    check (discount_type in ('NONE', 'COUPON', 'MANUAL_OVERRIDE', 'COUPON_AND_OVERRIDE')),
  add constraint event_registrations_original_fee_nonneg_check
    check (original_fee_pkr >= 0),
  add constraint event_registrations_discount_nonneg_check
    check (discount_pkr >= 0 and discount_pkr <= original_fee_pkr),
  add constraint event_registrations_fee_math_check
    check (fee_pkr = original_fee_pkr - discount_pkr),
  add constraint event_registrations_source_actor_check
    check (
      (registration_source = 'ONLINE' and created_by is null)
      or (registration_source = 'ADMIN_MANUAL' and created_by is not null and btrim(created_by) <> '')
    ),
  add constraint event_registrations_payment_method_consistency_check
    check (
      (payment_method = 'ONLINE_TRANSFER' and registration_source = 'ONLINE' and fee_pkr > 0)
      or (payment_method = 'CASH' and registration_source = 'ADMIN_MANUAL' and fee_pkr > 0)
      or (payment_method = 'FREE' and fee_pkr = 0)
      or (payment_method = 'COMPED' and registration_source = 'ADMIN_MANUAL' and fee_pkr = 0)
    ),
  add constraint event_registrations_discount_consistency_check
    check (
      (discount_type = 'NONE' and discount_pkr = 0 and coupon_code is null)
      or (discount_type = 'COUPON' and discount_pkr > 0 and coupon_code is not null and btrim(coupon_code) <> '')
      or (discount_type = 'MANUAL_OVERRIDE' and discount_pkr > 0 and coupon_code is null and registration_source = 'ADMIN_MANUAL')
      or (discount_type = 'COUPON_AND_OVERRIDE' and discount_pkr > 0 and coupon_code is not null and btrim(coupon_code) <> '' and registration_source = 'ADMIN_MANUAL')
    ),
  add constraint event_registrations_coupon_code_format_check
    check (coupon_code is null or coupon_code = upper(btrim(coupon_code)));

-- 5. Indexes for filtering, reporting, and fast coupon redemption counting
create index if not exists event_registrations_source_method_idx
  on public.event_registrations (registration_source, payment_method);

create index if not exists event_registrations_coupon_code_idx
  on public.event_registrations (coupon_code)
  where coupon_code is not null;

create index if not exists event_registrations_discount_type_idx
  on public.event_registrations (discount_type)
  where discount_type <> 'NONE';

-- 6. Column documentation
comment on column public.event_registrations.registration_source is
  'Origin of the registration: ONLINE (self-service form) or ADMIN_MANUAL (admin cash/manual desk).';
comment on column public.event_registrations.payment_method is
  'Settlement channel: ONLINE_TRANSFER, CASH, FREE (natively free or 100% coupon), or COMPED (admin 0 PKR waiver).';
comment on column public.event_registrations.original_fee_pkr is
  'Base catalog fee in PKR before any coupon or admin override; always satisfies fee_pkr = original_fee_pkr - discount_pkr.';
comment on column public.event_registrations.discount_pkr is
  'Total PKR discount applied (coupon and/or admin manual override).';
comment on column public.event_registrations.discount_type is
  'Discount reason: NONE, COUPON, MANUAL_OVERRIDE, or COUPON_AND_OVERRIDE.';
comment on column public.event_registrations.coupon_code is
  'Normalized uppercase coupon code redeemed on this registration, if any.';
comment on column public.event_registrations.created_by is
  'Admin email that created an ADMIN_MANUAL registration; NULL for ONLINE self-registrations.';
