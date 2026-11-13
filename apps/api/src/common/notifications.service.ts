import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'PUSH'] as const;
export type NotificationChannelCode = (typeof NOTIFICATION_CHANNELS)[number];

export const DELIVERY_STATUSES = ['PENDING', 'SENT', 'FAILED', 'SKIPPED'] as const;
export type NotificationDeliveryStatusCode = (typeof DELIVERY_STATUSES)[number];

type NotifyChannel = NotificationChannelCode;

const DEFAULT_CHANNELS: NotifyChannel[] = ['IN_APP', 'EMAIL', 'PUSH'];

function env(key: string): string | undefined {
  return process.env[key];
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly mail?: MailService,
  ) {}

  private cfg(key: string): string | undefined {
    return this.config?.get<string>(key) ?? env(key);
  }

  /**
   * Always succeeds from the caller's perspective (errors are logged, not thrown).
   */
  async notify(input: {
    userId: string;
    companyId?: string | null;
    title: string;
    body?: string;
    href?: string;
    templateCode?: string;
    dedupeKey?: string;
    channels?: NotifyChannel[];
  }): Promise<{ notificationId?: string; skipped?: boolean }> {
    try {
      const channels = (
        input.channels?.length ? input.channels : DEFAULT_CHANNELS
      ) as NotifyChannel[];

      const notification = await this.prisma.appNotification.create({
        data: {
          userId: input.userId,
          companyId: input.companyId ?? undefined,
          title: input.title,
          body: input.body,
          href: input.href,
        },
      });

      const smtpHost = this.cfg('SMTP_HOST');
      const smtpFrom = this.cfg('SMTP_FROM');
      const emailConfigured = Boolean(smtpHost && smtpFrom);

      const pushUrl = this.cfg('PUSH_PROVIDER_URL');
      const pushKey = this.cfg('PUSH_API_KEY');
      const pushConfigured = Boolean(pushUrl && pushKey);

      for (const channel of channels) {
        const dedupePart = input.dedupeKey
          ? `${input.dedupeKey}:${channel}`
          : undefined;

        try {
          if (channel === 'IN_APP') {
            await this.prisma.notificationDelivery.create({
              data: {
                notificationId: notification.id,
                userId: input.userId,
                companyId: input.companyId ?? undefined,
                channel,
                templateCode: input.templateCode ?? undefined,
                title: input.title,
                body: input.body,
                href: input.href,
                status: 'SENT',
                dedupeKey: dedupePart,
                sentAt: new Date(),
              },
            });
            continue;
          }

          if (channel === 'EMAIL') {
            let status: NotificationDeliveryStatusCode = emailConfigured
              ? 'PENDING'
              : 'SKIPPED';
            let lastError: string | null =
              status === 'SKIPPED'
                ? 'SMTP_HOST or SMTP_FROM not configured'
                : null;
            let sentAt: Date | null = null;

            if (emailConfigured && this.mail?.isConfigured()) {
              const userRow = await this.prisma.user.findUnique({
                where: { id: input.userId },
                select: { email: true },
              });
              if (userRow?.email) {
                const result = await this.mail.sendNotification({
                  to: userRow.email,
                  subject: input.title,
                  body: input.body ?? input.title,
                  href: input.href,
                  eyebrow: input.templateCode
                    ? String(input.templateCode).replace(/_/g, ' ')
                    : 'Notification',
                });
                if (result.ok) {
                  status = 'SENT';
                  sentAt = new Date();
                } else if (!result.skipped) {
                  lastError = result.error ?? 'Send failed';
                }
              } else {
                status = 'SKIPPED';
                lastError = 'User has no email';
              }
            }

            await this.prisma.notificationDelivery.create({
              data: {
                notificationId: notification.id,
                userId: input.userId,
                companyId: input.companyId ?? undefined,
                channel,
                templateCode: input.templateCode ?? undefined,
                title: input.title,
                body: input.body,
                href: input.href,
                status,
                dedupeKey: dedupePart,
                lastError,
                sentAt: sentAt ?? undefined,
              },
            });
            continue;
          }

          if (channel === 'PUSH') {
            const status: NotificationDeliveryStatusCode = pushConfigured
              ? 'PENDING'
              : 'SKIPPED';
            await this.prisma.notificationDelivery.create({
              data: {
                notificationId: notification.id,
                userId: input.userId,
                companyId: input.companyId ?? undefined,
                channel,
                templateCode: input.templateCode ?? undefined,
                title: input.title,
                body: input.body,
                href: input.href,
                status,
                dedupeKey: dedupePart,
                lastError:
                  status === 'SKIPPED'
                    ? 'PUSH_PROVIDER_URL or PUSH_API_KEY not configured'
                    : null,
              },
            });
          }
        } catch (err) {
          // Unique dedupe: treat as idempotent success
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === 'P2002'
          ) {
            continue;
          }
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`NotificationDelivery create failed: ${msg}`);
        }
      }

      return { notificationId: notification.id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`AppNotification create failed (non-blocking): ${msg}`);
      return { skipped: true };
    }
  }

  listForUser(userId: string, companyId?: string | null) {
    return this.prisma.appNotification.findMany({
      where: {
        userId,
        ...(companyId ? { OR: [{ companyId }, { companyId: null }] } : {}),
      },
      include: {
        company: { select: { id: true, code: true, nameEn: true, nameAr: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markRead(userId: string, id: string) {
    await this.prisma.appNotification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.appNotification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  configStatus() {
    const smtpHost = this.cfg('SMTP_HOST');
    const smtpFrom = this.cfg('SMTP_FROM');
    const smtpWebhook = this.cfg('SMTP_WEBHOOK_URL');
    const pushUrl = this.cfg('PUSH_PROVIDER_URL');
    const pushKey = this.cfg('PUSH_API_KEY');

    return {
      email: {
        smtpConfigured: Boolean(smtpHost && smtpFrom),
        webhookConfigured: Boolean(smtpWebhook),
      },
      push: {
        providerConfigured: Boolean(pushUrl && pushKey),
      },
    };
  }

  async retryPending(limit = 25) {
    const pending = await this.prisma.notificationDelivery.findMany({
      where: {
        status: 'PENDING',
        channel: { in: ['EMAIL', 'PUSH'] },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        notification: true,
      },
    });

    const maxAttempts = 5;
    let processed = 0;

    for (const row of pending) {
      if (row.attempts >= maxAttempts) {
        await this.prisma.notificationDelivery.update({
          where: { id: row.id },
          data: {
            status: 'FAILED',
            lastError: 'Max attempts exceeded',
          },
        });
        processed++;
        continue;
      }

      const lastTry = row.nextRetryAt;
      const backoffMs = Math.min(60_000, 2 ** row.attempts * 1000);
      if (lastTry && Date.now() - lastTry.getTime() < backoffMs) {
        continue;
      }

      const userRow = await this.prisma.user.findUnique({
        where: { id: row.userId },
        select: { id: true, email: true },
      });

      try {
        if (row.channel === 'EMAIL') {
          await this.deliverEmail({
            id: row.id,
            user: userRow ?? { email: null },
            notification: row.notification,
          });
        } else if (row.channel === 'PUSH') {
          await this.deliverPush({
            id: row.id,
            userId: row.userId,
            notification: row.notification,
          });
        }

        await this.prisma.notificationDelivery.update({
          where: { id: row.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            attempts: { increment: 1 },
            lastError: null,
            nextRetryAt: null,
          },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await this.prisma.notificationDelivery.update({
          where: { id: row.id },
          data: {
            attempts: { increment: 1 },
            lastError: msg.slice(0, 2000),
            nextRetryAt: new Date(Date.now() + backoffMs),
          },
        });
        this.logger.warn(`Delivery ${row.id} failed: ${msg}`);
      }
      processed++;
    }

    return { processed };
  }

  private async deliverEmail(row: {
    id: string;
    user: { email: string | null };
    notification: {
      id: string;
      title: string;
      body: string | null;
      href: string | null;
    } | null;
  }) {
    if (!row.user.email) {
      throw new Error('User has no email');
    }

    if (this.mail?.isConfigured()) {
      const result = await this.mail.sendNotification({
        to: row.user.email,
        subject: row.notification?.title ?? 'Notification',
        body: row.notification?.body ?? row.notification?.title ?? 'You have a new notice in Electi HR.',
        href: row.notification?.href ?? undefined,
      });
      if (!result.ok) {
        throw new Error(result.error ?? 'SMTP send failed');
      }
      return;
    }

    const webhook = this.cfg('SMTP_WEBHOOK_URL');
    if (!webhook) {
      throw new Error('SMTP not configured (set SMTP_* or SMTP_WEBHOOK_URL)');
    }
    const body = {
      to: row.user.email,
      subject: row.notification?.title ?? 'Notification',
      text: row.notification?.body ?? '',
      html: row.notification?.body ?? '',
      href: row.notification?.href,
      notificationId: row.notification?.id,
      deliveryId: row.id,
    };
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`SMTP webhook HTTP ${res.status}`);
    }
  }

  private async deliverPush(row: {
    id: string;
    userId: string;
    notification: {
      id: string;
      title: string;
      body: string | null;
      href: string | null;
    } | null;
  }) {
    const url = this.cfg('PUSH_PROVIDER_URL');
    const apiKey = this.cfg('PUSH_API_KEY');
    if (!url || !apiKey) {
      throw new Error('Push provider not configured');
    }
    const body = {
      userId: row.userId,
      title: row.notification?.title,
      body: row.notification?.body,
      href: row.notification?.href,
      notificationId: row.notification?.id,
      deliveryId: row.id,
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Push provider HTTP ${res.status}`);
    }
  }
}
