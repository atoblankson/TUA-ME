create table if not exists public.contacts (
  name_key text primary key,
  name text not null,
  address text not null
);
alter table public.contacts enable row level security;
