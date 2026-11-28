drop policy if exists "Allow public delete contacts" on public.contacts;
create policy "Allow public delete contacts" on public.contacts for delete using (true);
