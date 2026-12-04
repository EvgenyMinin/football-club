const moscowOffset = 3 * 60 * 60 * 1000;
const chatId = '-1001806098289';
const schedules = new Map([
  [1, { topicId: 197, day: 'во ВТОРНИК' }],
  [3, { topicId: 200, day: 'в ЧЕТВЕРГ' }],
]);

type TelegramResult = { ok: boolean; result?: { message_id: number } };

function sameSecret(expected: string | undefined, provided: string | null) {
  if (!expected || !provided || expected.length !== provided.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return difference === 0;
}

async function telegram(
  token: string,
  method: 'sendPoll' | 'pinChatMessage',
  payload: object,
): Promise<TelegramResult> {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, ...payload }),
    signal: AbortSignal.timeout(6000),
  });
  return response.ok ? response.json() : { ok: false };
}

const trainingDateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
});

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (
    !sameSecret(
      Deno.env.get('TELEGRAM_NOTIFICATIONS_SECRET'),
      request.headers.get('x-notification-secret'),
    )
  ) {
    return new Response(null, { status: 401 });
  }

  const localDay = new Date(Date.now() + moscowOffset);
  const schedule = schedules.get(localDay.getUTCDay());
  if (!schedule) return Response.json({ result: 'nothing_scheduled' });

  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) return Response.json({ result: 'bot_token_missing' }, { status: 503 });

  localDay.setUTCDate(localDay.getUTCDate() + 1);
  localDay.setUTCHours(11, 0, 0, 0);
  const closeAt = localDay.getTime() - moscowOffset;

  let poll: TelegramResult;
  try {
    poll = await telegram(token, 'sendPoll', {
      message_thread_id: schedule.topicId,
      question: `Сбор ${schedule.day} (${trainingDateFormat.format(closeAt)}) в 21:15 в Новом Оккервиле`,
      options: ['Приду', 'Не смогу', 'Резерв'].map((text) => ({ text })),
      is_anonymous: false,
      allows_multiple_answers: false,
      close_date: closeAt / 1000,
    });
  } catch {
    return Response.json({ result: 'telegram_unavailable' }, { status: 502 });
  }

  const messageId = poll.result?.message_id;
  if (!poll.ok || !messageId) {
    return Response.json({ result: 'poll_rejected' }, { status: 502 });
  }

  const pin = await telegram(token, 'pinChatMessage', {
    message_id: messageId,
    disable_notification: true,
  }).catch(() => ({ ok: false }));

  return Response.json({
    result: pin.ok ? 'poll_pinned' : 'poll_sent_pin_failed',
    message_id: messageId,
  });
});
