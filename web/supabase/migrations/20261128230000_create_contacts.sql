create table if not exists public.contacts (
  name_key text primary key,
  name text not null,
  address text not null
);

alter table public.contacts enable row level security;

drop policy if exists "Allow public read contacts" on public.contacts;
create policy "Allow public read contacts" on public.contacts for select using (true);

drop policy if exists "Allow public upsert contacts" on public.contacts;
create policy "Allow public upsert contacts" on public.contacts for insert with check (true);

drop policy if exists "Allow public update contacts" on public.contacts;
create policy "Allow public update contacts" on public.contacts for update using (true);
