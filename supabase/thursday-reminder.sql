-- EZPA Thursday attendance reminder
-- Run ONCE in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Sends a push every Thursday 20:00 Asia/Muscat (16:00 UTC) to members
-- who have not confirmed attendance yet (guests excluded).
-- If everyone has confirmed, nothing is sent.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('ezpa-thursday-reminder')
where exists (select 1 from cron.job where jobname = 'ezpa-thursday-reminder');

select cron.schedule(
  'ezpa-thursday-reminder',
  '0 16 * * 4',
  $job$
  with pending_members as (
    select jsonb_agg(id) as member_ids from public.ezba_league_members
    where coalesce(confirmed, false) = false
      and coalesce(is_guest, false) = false
  )
  select net.http_post(
    url := 'https://eooytvurkabmiooknbgk.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvb3l0dnVya2FibWlvb2tuYmdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwODY1NDcsImV4cCI6MjA5ODY2MjU0N30.deedSR1LO626DI42ANa6R9PX4USMZR_ss9SVrL_BR7s',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvb3l0dnVya2FibWlvb2tuYmdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwODY1NDcsImV4cCI6MjA5ODY2MjU0N30.deedSR1LO626DI42ANa6R9PX4USMZR_ss9SVrL_BR7s'
    ),
    body := jsonb_build_object(
      'title', '⚽ ليلة العزبة بكرة!',
      'body', 'لسه ما أكدت حضورك. ادخل التطبيق وأكد عشان نجهز القرعة 🔥',
      'memberIds', member_ids,
      'url', './index.html#members',
      'tag', 'ezba-thursday-reminder'
    )
  )
  from pending_members
  where member_ids is not null;
  $job$
);

-- Verify: should list the job with schedule '0 16 * * 4'
select jobname, schedule, active from cron.job where jobname = 'ezpa-thursday-reminder';
