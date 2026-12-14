-- Telegram notifications for status changes — step 1 of 2
-- Run once in Supabase → SQL Editor. Safe to re-run. Replace __TOKEN__ with the bot token first.
-- The bot token is stored encrypted in Supabase Vault, never in the website code.

create extension if not exists pg_net with schema extensions;

-- 1. Bot token → Vault
do $$
declare existing uuid;
begin
  select id into existing from vault.secrets where name = 'telegram_bot_token';
  if existing is null then
    perform vault.create_secret('__TOKEN__', 'telegram_bot_token', 'Telegram bot for relationship status');
  else
    perform vault.update_secret(existing, '__TOKEN__');
  end if;
end $$;

-- 2. Chats that get notifications (filled in step 2)
create table if not exists public.telegram_chats (
  chat_id    bigint primary key,
  first_name text,
  linked_at  timestamptz not null default now()
);
alter table public.telegram_chats enable row level security;   -- no policies: not readable from the website

-- 3. Send a message on every status change
create or replace function public.notify_status_change()
returns trigger
language plpgsql security definer set search_path = public, extensions
as $$
declare
  token text;
  chat  bigint;
  title text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'telegram_bot_token' limit 1;
  if token is null then
    return new;
  end if;
  title := case new.status
    when 1 then '💜 01 RUNNING ON EMPTY'
    when 2 then '💔 02 NOT SO HOT'
    when 3 then '💗 03 CRAZY IN LOVE'
    else        '✨ 04 HOT TOGETHER'
  end;
  for chat in select chat_id from public.telegram_chats loop
    perform net.http_post(
      url     := 'https://api.telegram.org/bot' || token || '/sendMessage',
      body    := jsonb_build_object(
                   'chat_id', chat,
                   'text', coalesce(nullif(new.display_name, ''), 'Someone') || ' changed status:' || chr(10) || title,
                   'reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(jsonb_build_array(
                     jsonb_build_object('text', 'Open', 'url', 'https://6karai9.github.io/relationship-status/')))))
      ,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end loop;
  return new;
end;
$$;
revoke all on function public.notify_status_change() from public, anon, authenticated;

drop trigger if exists relationship_users_notify on public.relationship_users;
create trigger relationship_users_notify
  after update of status on public.relationship_users
  for each row execute function public.notify_status_change();

-- 4. Helper for step 2: saves chats from the last getUpdates answer and asks Telegram again
create or replace function public.telegram_link_chats()
returns table (chat_id bigint, first_name text)
language plpgsql security definer set search_path = public, extensions, net
as $$
#variable_conflict use_column
declare
  token text;
  resp  jsonb;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'telegram_bot_token' limit 1;
  select r.content::jsonb into resp
    from net._http_response r
    where r.status_code = 200 and r.content like '{"ok":true,"result":[%'
    order by r.created desc limit 1;
  if resp is not null then
    insert into public.telegram_chats as t (chat_id, first_name)
    select distinct on ((u -> 'message' -> 'chat' ->> 'id')::bigint)
           (u -> 'message' -> 'chat' ->> 'id')::bigint, u -> 'message' -> 'chat' ->> 'first_name'
    from jsonb_array_elements(resp -> 'result') u
    where u -> 'message' -> 'chat' ->> 'type' = 'private'
    on conflict (chat_id) do update set first_name = excluded.first_name;
  end if;
  perform net.http_get('https://api.telegram.org/bot' || token || '/getUpdates');
  return query select c.chat_id, c.first_name from public.telegram_chats c;
end;
$$;
revoke all on function public.telegram_link_chats() from public, anon, authenticated;

-- 5. Optional: names shown in the messages (instead of the e-mail prefix)
-- update public.relationship_users set display_name = 'Name' where slot = 1;
-- update public.relationship_users set display_name = 'Name' where slot = 2;
