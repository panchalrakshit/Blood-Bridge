/**
 * Outbound email/SMS transport.
 *
 * STATUS: blocked-by-config. No email or SMS provider is configured and no
 * external keys are required to run BloodBridge locally. The only transport
 * shipped is a console dev transport that logs what *would* be sent.
 *
 * To enable real delivery later, implement NotificationTransport with a
 * provider (e.g. SMTP / SES for email, Twilio / MSG91 for SMS), read its
 * credentials from environment variables, and swap `transport` below.
 * Never hard-code provider keys.
 */
export interface OutboundMessage {
  to: string;
  channel: 'email' | 'sms';
  subject?: string;
  body: string;
}

export interface NotificationTransport {
  readonly name: string;
  send(message: OutboundMessage): Promise<void>;
}

class ConsoleDevTransport implements NotificationTransport {
  readonly name = 'console-dev (blocked-by-config: no email/SMS provider configured)';
  async send(message: OutboundMessage): Promise<void> {
    // Dev only: log instead of delivering. Do not log secrets here.
    console.log(
      `[notifications-transport] ${message.channel} to=${message.to}` +
        (message.subject ? ` subject="${message.subject}"` : '') +
        ` body="${message.body}"`,
    );
  }
}

export const transport: NotificationTransport = new ConsoleDevTransport();

export async function sendEmail(to: string, subject: string, body: string): Promise<void> {
  await transport.send({ to, channel: 'email', subject, body });
}

export async function sendSms(to: string, body: string): Promise<void> {
  await transport.send({ to, channel: 'sms', body });
}
