-- Shared rate-limit counters (login, Ask, runs, setup). Platform-wide, not tenant data:
-- the app reaches this table only through system() with app.bypass.
create table rate_limit_hits (
  id bigserial primary key,
  key_hash text not null,
  at timestamptz not null default now()
);
create index rate_limit_hits_key_at on rate_limit_hits (key_hash, at);

alter table rate_limit_hits enable row level security;
alter table rate_limit_hits force row level security;
create policy system_only on rate_limit_hits using (spark_bypass()) with check (spark_bypass());

grant select, insert, update, delete on rate_limit_hits to spark_rls;
grant usage, select on sequence rate_limit_hits_id_seq to spark_rls;
