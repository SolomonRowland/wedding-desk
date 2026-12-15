// The Wedding Desk: phone notifications (Web Push).
// Called two ways:
//   1. By the app, signed in:  { kind: 'test' } sends to your own phones; { kind: 'change', wedding } tells the others in that wedding
//   2. By the schedule in push.sql, with the x-cron-secret header:  { kind: 'tick' } every 15 minutes
// Secrets it reads (Supabase, Edge Functions, Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  (required) the key pair; the public one is also in src/app.html
//   CRON_SECRET                          (required) the same value as in push.sql
//   VAPID_SUBJECT                        (optional) a mailto: or https: contact for the push services
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself; never paste them anywhere.
// Deploy with "Verify JWT" turned OFF. The function checks the sign-in itself.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (k: string) => (Deno.env.get(k) || '').trim();
const admin = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

type Sub = { endpoint: string; user_id: string; wedding_id: string; sub: any; prefs: Record<string, boolean>; tz: string };
type Msg = { title: string; body: string; tag?: string; url?: string };

// "YYYY-MM-DD" and the hour, in the phone's own time zone.
function local(tz: string, addDays = 0) {
  let zone = tz; try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { zone = 'America/New_York'; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(Date.now() + addDays * 864e5)).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
}
const money = (n: unknown) => '$' + Math.round(+n || 0).toLocaleString('en-US');
const open = (t: any) => t && t.Status !== 'Completed' && t.Status !== 'Cancelled';
const list = (a: string[]) => a.length <= 2 ? a.join(' and ') : `${a.slice(0, 2).join(', ')} and ${a.length - 2} more`;
const weekday = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

async function send(db: any, s: Sub, msg: Msg) {
  try { await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 60 * 60 * 12 }); return true; }
  catch (e: any) { if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.from('push_subs').delete().eq('endpoint', s.endpoint); return false; }
}
// Send once per key: the key is claimed first, so two runs never both send it.
async function once(db: any, key: string, s: Sub, msg: Msg) {
  const { error } = await db.from('push_sent').insert({ key });
  if (error) return false;
  return send(db, s, msg);
}

// What a phone should hear about today, from the plan.
function dueToday(data: any, tz: string) {
  const today = local(tz).day, in3 = local(tz, 3).day, in7 = local(tz, 7).day;
  const tasks = (data.tasks || []).filter(open), pays = (data.payments || []).filter((p: any) => p && p.Status !== 'Paid' && p['Due Date']);
  return {
    today,
    overdue: tasks.filter((t: any) => t['Due Date'] && t['Due Date'] < today),
    todayTasks: tasks.filter((t: any) => t['Due Date'] === today),
    soonTasks: tasks.filter((t: any) => t['Due Date'] === in3),
    pay3: pays.filter((p: any) => p['Due Date'] === in3),
    pay7: pays.filter((p: any) => p['Due Date'] === in7),
    payToday: pays.filter((p: any) => p['Due Date'] === today),
    wd: data.details?.wd || ''
  };
}

async function tick(db: any) {
  const { data: subs } = await db.from('push_subs').select('*');
  const byWedding: Record<string, Sub[]> = {};
  for (const s of (subs || []) as Sub[]) (byWedding[s.wedding_id] = byWedding[s.wedding_id] || []).push(s);
  let sent = 0;
  for (const [wid, list_] of Object.entries(byWedding)) {
    const { data: row } = await db.from('wedding_state').select('data').eq('wedding_id', wid).single();
    const data = row?.data || {};
    const { data: mem } = await db.from('members').select('user_id').eq('wedding_id', wid);
    const still = new Set((mem || []).map((m: any) => m.user_id));
    for (const s of list_) {
      if (!still.has(s.user_id)) { await db.from('push_subs').delete().eq('endpoint', s.endpoint); continue; } // removed from the wedding
      const L = local(s.tz || 'America/New_York');
      if (L.hour < 8 || L.hour >= 21) continue; // only between 8 AM and 9 PM on that phone
      const d = dueToday(data, s.tz), P = s.prefs || {}, k = (x: string) => `${x}:${s.endpoint.slice(-40)}:${d.today}`;
      if (P.morning !== false && L.hour < 12) { // the morning summary goes out between 8 AM and noon
        const bits = [];
        if (d.todayTasks.length) bits.push(`${d.todayTasks.length} ${d.todayTasks.length === 1 ? 'task' : 'tasks'} due today: ${list(d.todayTasks.map((t: any) => t.Task))}`);
        if (d.overdue.length) bits.push(`${d.overdue.length} overdue`);
        if (d.payToday.length) bits.push(`pay ${list(d.payToday.map((p: any) => `${p.Vendor} ${money(p.Amount)}`))} today`);
        if (d.wd && d.wd >= d.today) { const n = Math.round((Date.parse(d.wd) - Date.parse(d.today)) / 864e5); if (n === 0) bits.unshift('Today is the day'); else if (n <= 30 || n % 50 === 0) bits.unshift(`${n} ${n === 1 ? 'day' : 'days'} to go`); }
        if (bits.length && await once(db, k('morning'), s, { title: 'Good morning', body: bits.join(' · '), tag: 'morning', url: './#home' })) sent++;
      }
      if (P.tasks !== false && d.soonTasks.length && await once(db, k('tasks3'), s, { title: `Due ${weekday(local(s.tz, 3).day)}`, body: list(d.soonTasks.map((t: any) => t.Task)), tag: 'tasks', url: './#plan' })) sent++;
      if (P.pay !== false) {
        for (const [days, ps] of [[3, d.pay3], [7, d.pay7]] as [number, any[]][]) {
          if (ps.length && await once(db, k('pay' + days), s, { title: `Payment due in ${days} days`, body: list(ps.map((p: any) => `${p.Vendor}: ${money(p.Amount)}`)), tag: 'pay', url: './#money' })) sent++;
        }
      }
    }
  }
  return sent;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return json({ error: 'Add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Edge Functions, Secrets.' }, 500);
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'https://weddingdesk.roveloper.com/', pub, priv);
  const db = admin();
  let body: any = {}; try { body = await req.json(); } catch { /* empty */ }

  if (body.kind === 'tick') {
    if (!env('CRON_SECRET') || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return json({ error: 'not allowed' }, 401);
    return json({ sent: await tick(db) });
  }

  // Everything else needs a signed-in person.
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(token);
  const me = u?.user; if (!me) return json({ error: 'sign in first' }, 401);

  if (body.kind === 'test') {
    const { data: subs } = await db.from('push_subs').select('*').eq('user_id', me.id);
    let n = 0; for (const s of subs || []) if (await send(db, s, { title: 'The Wedding Desk', body: 'Notifications are on for this phone.', tag: 'test', url: './#home' })) n++;
    return json({ sent: n });
  }

  if (body.kind === 'change' && typeof body.wedding === 'string') {
    const { data: m } = await db.from('members').select('name,access').eq('wedding_id', body.wedding).eq('user_id', me.id).single();
    if (!m || m.access === 'viewer') return json({ error: 'not a member' }, 403);
    const { data: subs } = await db.from('push_subs').select('*').eq('wedding_id', body.wedding).neq('user_id', me.id);
    const bucket = Math.floor(Date.now() / (30 * 60e3)); // at most one every 30 minutes for each phone
    const who = String(m.name || 'Someone').split(' ')[0];
    let n = 0;
    for (const s of (subs || []) as Sub[]) {
      if (s.prefs?.change === false) continue;
      if (await once(db, `change:${s.endpoint.slice(-40)}:${bucket}`, s, { title: 'The Wedding Desk', body: `${who} updated your wedding plan.`, tag: 'change', url: './#home' })) n++;
    }
    return json({ sent: n });
  }
  return json({ error: 'unknown kind' }, 400);
});
