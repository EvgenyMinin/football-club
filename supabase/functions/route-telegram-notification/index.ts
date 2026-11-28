const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const chatIdPattern = /^-?\d+$/;

function reply(status: number, result: string) {
  return Response.json({ result }, { status });
}

function sameSecret(expected: string, provided: string) {
  if (expected.length !== provided.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply(405, 'method_not_allowed');

  const secret = Deno.env.get('TELEGRAM_NOTIFICATIONS_SECRET');
  if (!secret || !sameSecret(secret, request.headers.get('x-notification-secret') ?? '')) {
    return reply(401, 'unauthorized');
  }
  if (Deno.env.get('TELEGRAM_NOTIFICATIONS_ENABLED') !== 'true') {
    return reply(200, 'disabled');
  }

  const payload = await request.json().catch(() => null);
  const groupId = payload?.group_id;
  const message = payload?.message;
  if (
    typeof groupId !== 'string' ||
    !uuid.test(groupId) ||
    typeof message !== 'string' ||
    !message.trim()
  ) {
    return reply(400, 'invalid_notification');
  }

  let chats: unknown;
  try {
    chats = JSON.parse(Deno.env.get('TELEGRAM_CHAT_IDS_BY_GROUP') ?? '{}');
  } catch {
    return reply(500, 'invalid_chat_configuration');
  }
  if (!chats || typeof chats !== 'object' || Array.isArray(chats)) {
    return reply(500, 'invalid_chat_configuration');
  }

  const key = groupId.toLowerCase();
  if (!Object.hasOwn(chats, key)) return reply(200, 'group_not_configured');

  const route = (chats as Record<string, unknown>)[key];
  const entry =
    route && typeof route === 'object' && !Array.isArray(route)
      ? (route as Record<string, unknown>)
      : { chat_id: route, topic_id: undefined };
  const { chat_id: chatId, topic_id: topicId } = entry;
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (typeof chatId !== 'string' || !chatIdPattern.test(chatId) || !token) {
    return reply(500, 'invalid_chat_configuration');
  }
  if (
    topicId !== undefined &&
    (typeof topicId !== 'number' || !Number.isSafeInteger(topicId) || topicId <= 0)
  ) {
    return reply(500, 'invalid_chat_configuration');
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_thread_id: topicId,
        text: message,
        parse_mode: 'HTML',
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return reply(502, 'telegram_rejected');
    const result = await response.json();
    return result.ok === true ? reply(200, 'sent') : reply(502, 'telegram_rejected');
  } catch {
    return reply(502, 'telegram_unavailable');
  }
});
