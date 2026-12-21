-- GENESIS Extreme run packs.
-- NOT APPLIED. Review, then run once in the Supabase project chosen for OBM University.
-- Everything here is reachable only with the service-role key (Netlify functions).
-- Tables hold no browser-readable data: RLS is on with no policies, and anon/authenticated are revoked.
-- Stored: a keyed hash of each access code (never the code), the buyer's email (for support/resend),
-- run counters, and a per-day run counter.

create table if not exists public.genesis_packs (
  id              uuid primary key default gen_random_uuid(),
  payment_id      text not null unique,
  code_hash       text not null unique,
  email           text,
  runs_total      integer not null check (runs_total > 0),
  runs_remaining  integer not null check (runs_remaining >= 0),
  refunds_used    integer not null default 0 check (refunds_used >= 0),
  revoked         boolean not null default false,
  amount_cents    integer not null check (amount_cents >= 0),
  currency        text not null default 'USD',
  emailed_at      timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists public.genesis_runs (
  run_id        uuid primary key,
  pack_id       uuid not null references public.genesis_packs(id),
  phases_total  integer not null check (phases_total between 3 and 4),
  phases_done   integer not null default 1 check (phases_done >= 0),
  status        text not null default 'active' check (status in ('active','refunded')),
  created_at    timestamptz not null default now()
);
create index if not exists genesis_runs_pack_idx on public.genesis_runs(pack_id);

create table if not exists public.genesis_daily (
  day   date primary key,
  runs  integer not null default 0 check (runs >= 0)
);

alter table public.genesis_packs enable row level security;
alter table public.genesis_runs  enable row level security;
alter table public.genesis_daily enable row level security;
revoke all on public.genesis_packs, public.genesis_runs, public.genesis_daily from public, anon, authenticated;

-- Record a paid pack once per Square payment. Safe to call again on webhook redelivery.
create or replace function public.genesis_issue_pack(
  p_payment_id text, p_code_hash text, p_email text, p_runs integer, p_amount_cents integer, p_currency text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer; k public.genesis_packs;
begin
  if p_runs is null or p_runs < 1 or p_runs > 1000 then raise exception 'bad run count'; end if;
  insert into public.genesis_packs(payment_id, code_hash, email, runs_total, runs_remaining, amount_cents, currency)
  values (p_payment_id, p_code_hash, p_email, p_runs, p_runs, p_amount_cents, coalesce(p_currency,'USD'))
  on conflict (payment_id) do nothing;
  get diagnostics n = row_count;
  select * into k from public.genesis_packs where payment_id = p_payment_id;
  return jsonb_build_object('created', n = 1, 'emailed', k.emailed_at is not null,
                            'hash_match', k.code_hash = p_code_hash, 'revoked', k.revoked);
end $$;

create or replace function public.genesis_mark_emailed(p_payment_id text)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.genesis_packs set emailed_at = now() where payment_id = p_payment_id and emailed_at is null;
$$;

-- Used when Square reports a full refund. Runs already consumed are not recoverable.
create or replace function public.genesis_revoke_pack(p_payment_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare k public.genesis_packs;
begin
  select * into k from public.genesis_packs where payment_id = p_payment_id for update;
  if not found then return jsonb_build_object('found', false); end if;
  update public.genesis_packs set revoked = true, runs_remaining = 0 where id = k.id;
  return jsonb_build_object('found', true, 'runs_removed', k.runs_remaining);
end $$;

-- Reserve one run and the first phase. Counts toward the global daily cap.
create or replace function public.genesis_start_run(
  p_code_hash text, p_run_id uuid, p_phases integer, p_daily_cap integer
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare k public.genesis_packs; d integer; rem integer; today date := (now() at time zone 'utc')::date;
begin
  if p_phases not between 3 and 4 then raise exception 'bad phase count'; end if;
  select * into k from public.genesis_packs where code_hash = p_code_hash for update;
  if not found then return jsonb_build_object('status','invalid'); end if;
  if k.revoked then return jsonb_build_object('status','revoked'); end if;
  if k.runs_remaining <= 0 then return jsonb_build_object('status','empty'); end if;
  if p_daily_cap is null or p_daily_cap < 1 then return jsonb_build_object('status','daily_cap'); end if;
  insert into public.genesis_daily(day, runs) values (today, 1)
    on conflict (day) do update set runs = public.genesis_daily.runs + 1
    where public.genesis_daily.runs < p_daily_cap
    returning runs into d;
  if d is null then return jsonb_build_object('status','daily_cap'); end if;
  update public.genesis_packs set runs_remaining = runs_remaining - 1 where id = k.id returning runs_remaining into rem;
  insert into public.genesis_runs(run_id, pack_id, phases_total) values (p_run_id, k.id, p_phases);
  return jsonb_build_object('status','ok','runs_remaining', rem);
end $$;

-- Claim the next phase of a run exactly once (blocks replay of a continuation).
create or replace function public.genesis_claim_phase(p_run_id uuid, p_code_hash text, p_step integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare rem integer;
begin
  update public.genesis_runs r set phases_done = p_step + 1
    from public.genesis_packs k
   where r.run_id = p_run_id and r.pack_id = k.id and k.code_hash = p_code_hash
     and k.revoked = false and r.status = 'active' and r.phases_done = p_step and p_step < r.phases_total
  returning k.runs_remaining into rem;
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'runs_remaining', rem);
end $$;

-- Give a phase back after a provider failure so the same continuation can be retried.
create or replace function public.genesis_release_phase(p_run_id uuid, p_step integer)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.genesis_runs set phases_done = p_step
   where run_id = p_run_id and phases_done = p_step + 1 and status = 'active';
$$;

-- Refund a run whose very first phase failed. At most 2 refunds per code.
create or replace function public.genesis_refund_run(p_run_id uuid, p_code_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.genesis_runs; k public.genesis_packs;
begin
  select * into k from public.genesis_packs where code_hash = p_code_hash for update;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into r from public.genesis_runs where run_id = p_run_id and pack_id = k.id for update;
  if not found or r.status <> 'active' or r.phases_done <> 1 then return jsonb_build_object('ok', false); end if;
  if k.refunds_used >= 2 then return jsonb_build_object('ok', false, 'reason', 'limit'); end if;
  update public.genesis_runs set status = 'refunded' where run_id = r.run_id;
  if not k.revoked then
    update public.genesis_packs set runs_remaining = runs_remaining + 1, refunds_used = refunds_used + 1 where id = k.id;
  end if;
  update public.genesis_daily set runs = runs - 1 where day = (r.created_at at time zone 'utc')::date and runs > 0;
  return jsonb_build_object('ok', true);
end $$;

-- Only the service role (Netlify functions) may call these.
revoke all on function
  public.genesis_issue_pack(text,text,text,integer,integer,text),
  public.genesis_mark_emailed(text),
  public.genesis_revoke_pack(text),
  public.genesis_start_run(text,uuid,integer,integer),
  public.genesis_claim_phase(uuid,text,integer),
  public.genesis_release_phase(uuid,integer),
  public.genesis_refund_run(uuid,text)
from public, anon, authenticated;
grant execute on function
  public.genesis_issue_pack(text,text,text,integer,integer,text),
  public.genesis_mark_emailed(text),
  public.genesis_revoke_pack(text),
  public.genesis_start_run(text,uuid,integer,integer),
  public.genesis_claim_phase(uuid,text,integer),
  public.genesis_release_phase(uuid,integer),
  public.genesis_refund_run(uuid,text)
to service_role;
