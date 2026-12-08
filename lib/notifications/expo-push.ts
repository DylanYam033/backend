// Cliente mínimo de Expo Push API: https://docs.expo.dev/push-notifications/sending-notifications/
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default' | null;
  channelId?: string;
}

export type PushSender = (messages: ExpoPushMessage[]) => Promise<void>;

export const enviarExpoPush: PushSender = async (messages) => {
  if (messages.length === 0) return;
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('[push] Expo respondió', res.status, json);
    return;
  }
  // Los tickets con error (p. ej. DeviceNotRegistered) se registran para diagnóstico
  for (const ticket of json?.data ?? []) {
    if (ticket.status === 'error') console.warn('[push] ticket con error:', ticket.message, ticket.details);
  }
};
