create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule('darwin-tick', '17 * * * *', $job$
  select net.http_post(
    url := 'https://nnenmzbovxhdybvqelil.supabase.co/functions/v1/darwin',
    headers := jsonb_build_object('content-type', 'application/json', 'x-intern-token', (select valoare from public.intern where cheie = 'token')),
    body := '{"action":"tick"}'::jsonb,
    timeout_milliseconds := 140000
  );
$job$);
