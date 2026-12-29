type Poll = {
  chat: string;
  closeAt: number;
  rule: { day: number; topic: string; start: string; venue: string };
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(result: string, status = 200) {
  return Response.json({ result }, { status, headers: cors });
}

function sameSecret(expected: string | undefined, provided: string | null) {
  if (!expected || !provided || expected.length !== provided.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return difference === 0;
}

async function rpc(name: string, args: object, authorization?: string) {
  const key = Deno.env.get(authorization ? 'SUPABASE_ANON_KEY' : 'SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  if (!key || !url) throw Error('Missing configuration');
  return fetch(url + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: authorization ?? 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(4500),
  });
}

async function telegram(
  token: string,
  method: 'getChat' | 'sendPoll' | 'pinChatMessage',
  payload: object,
) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(6000),
  });
  return response.ok ? response.json() : { ok: false };
}

// The browser can save a schedule, never invoke publication. PostgREST validates
// the caller's JWT and group ownership before any privileged operation.
async function saveSchedule(request: Request, token: string) {
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return reply('unauthorized', 401);
  const input = await request.json().catch(() => null);
  if (
    input?.action !== 'save' ||
    typeof input.groupId !== 'string' ||
    typeof input.chat !== 'string' ||
    !/^-[1-9][0-9]{4,15}$/.test(input.chat) ||
    !Array.isArray(input.days) ||
    input.days.length < 1 ||
    input.days.length > 7 ||
    !Number.isInteger(input.revision)
  )
    return reply('invalid_schedule', 400);

  const read = await rpc('telegram_poll_schedule', { p_group_id: input.groupId }, auth);
  if (!read.ok) return reply('forbidden', 403);
  const settings = await read.json();
  if (settings.revision !== input.revision) return reply('schedule_changed', 409);

  if (settings.chat !== input.chat) {
    const chat = await telegram(token, 'getChat', { chat_id: input.chat });
    if (
      !chat.ok ||
      String(chat.result?.id) !== input.chat ||
      !['group', 'supergroup'].includes(chat.result.type) ||
      !chat.result.description?.includes(settings.code)
    )
      return reply('chat_unverified', 400);
    if (!chat.result.is_forum && input.days.some((rule: Poll['rule']) => rule?.topic))
      return reply('not_forum', 400);
  }

  const saved = await rpc('save_verified_poll_schedule', {
    p_group_id: input.groupId,
    p_owner: settings.owner,
    p_revision: settings.revision,
    p_chat: input.chat,
    p_days: input.days,
  });
  if (saved.ok) return reply('saved');
  const error = await saved.json().catch(() => ({}));
  if (error.code === '23505') return reply('chat_in_use', 409);
  if (error.message === 'schedule_changed') return reply('schedule_changed', 409);
  return reply('invalid_schedule', 400);
}

const trainingDateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
});
const weekdays = [
  'в ПОНЕДЕЛЬНИК',
  'во ВТОРНИК',
  'в СРЕДУ',
  'в ЧЕТВЕРГ',
  'в ПЯТНИЦУ',
  'в СУББОТУ',
  'в ВОСКРЕСЕНЬЕ',
];

async function publish(token: string, { chat, closeAt, rule }: Poll) {
  const poll = await telegram(token, 'sendPoll', {
    chat_id: chat,
    message_thread_id: rule.topic ? Number(rule.topic) : undefined,
    question: `Сбор ${weekdays[rule.day - 1]} (${trainingDateFormat.format(closeAt * 1000)}) в ${rule.start} ${rule.venue}`,
    options: ['Приду', 'Не смогу', 'Резерв'].map((text) => ({ text })),
    is_anonymous: false,
    allows_multiple_answers: false,
    close_date: closeAt,
  });
  if (!poll.ok || !poll.result?.message_id) return 'failed';
  const pin = await telegram(token, 'pinChatMessage', {
    chat_id: chat,
    message_id: poll.result.message_id,
    disable_notification: true,
  }).catch(() => null);
  return pin?.ok ? 'pinned' : 'sent';
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return reply('method_not_allowed', 405);
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) return reply('bot_token_missing', 503);
  try {
    if (!request.headers.has('x-notification-secret')) return await saveSchedule(request, token);
    if (
      !sameSecret(
        Deno.env.get('TELEGRAM_NOTIFICATIONS_SECRET'),
        request.headers.get('x-notification-secret'),
      )
    ) {
      return reply('unauthorized', 401);
    }
    const response = await rpc('claim_scheduled_group_polls', {});
    if (!response.ok) return reply('schedule_unavailable', 503);
    const polls: Poll[] = await response.json();
    const results = await Promise.all(polls.map((p) => publish(token, p).catch(() => 'failed')));
    const failed = results.filter((r) => r === 'failed').length;
    return Response.json(
      {
        sent: polls.length - failed,
        pinned: results.filter((r) => r === 'pinned').length,
        failed,
      },
      { status: failed ? 502 : 200 },
    );
  } catch {
    return reply('unavailable', 503);
  }
});
