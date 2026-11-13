import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { requireCompanyId, assertPermission } from '../../common/tenant';
import { BRAND } from '../../common/branding';

export type AiSource = {
  id: string;
  title: string;
  version?: number;
  folder?: string;
};

type ToolBundle = {
  toolCalls: Array<{ name: string; result: unknown }>;
  sources: AiSource[];
  facts: string[];
};

@Injectable()
export class AiService {
  constructor(private readonly prisma: PrismaService) {}

  async chat(user: AuthUser, message: string, conversationId?: string) {
    assertPermission(user, 'ai.use');
    const companyId = requireCompanyId(user);

    let conversation = conversationId
      ? await this.prisma.aiConversation.findFirst({
          where: { id: conversationId, companyId, userId: user.userId },
        })
      : null;

    if (!conversation) {
      conversation = await this.prisma.aiConversation.create({
        data: {
          companyId,
          userId: user.userId,
          title: message.slice(0, 60),
        },
      });
    }

    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: message,
      },
    });

    const bundle = await this.gatherCompanyFacts(user, companyId, message);
    const provider = process.env.OPENAI_API_KEY ? 'openai' : 'local-rules';
    const reply =
      provider === 'openai'
        ? await this.replyWithOpenAI(message, bundle)
        : this.replyLocal(bundle, message);

    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: reply,
        toolCalls: bundle.toolCalls as object,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'AI_TOOL',
        entityType: 'AiConversation',
        entityId: conversation.id,
        summary: 'AI assistant query',
      },
    });

    return {
      conversationId: conversation.id,
      reply,
      sources: bundle.sources,
      provider,
    };
  }

  private async gatherCompanyFacts(
    user: AuthUser,
    companyId: string,
    message: string,
  ): Promise<ToolBundle> {
    const lower = message.toLowerCase();
    const toolCalls: ToolBundle['toolCalls'] = [];
    const sources: AiSource[] = [];
    const facts: string[] = [];

    const can = (code: string) => user.permissions.includes(code);

    if (can('employees.read')) {
      const [total, saudi, expat, probation] = await Promise.all([
        this.prisma.employee.count({ where: { companyId, deletedAt: null } }),
        this.prisma.employee.count({
          where: { companyId, deletedAt: null, workforceType: 'SAUDI' },
        }),
        this.prisma.employee.count({
          where: { companyId, deletedAt: null, workforceType: 'EXPAT' },
        }),
        this.prisma.employee.count({
          where: { companyId, deletedAt: null, status: 'PROBATION' },
        }),
      ]);
      toolCalls.push({
        name: 'employees.snapshot',
        result: { total, saudi, expat, probation },
      });
      facts.push(
        `Headcount: ${total} (Saudi ${saudi}, Expat ${expat}, Probation ${probation}).`,
      );
    }

    if (can('leave.read')) {
      const onLeave = await this.prisma.leaveRequest.count({
        where: {
          companyId,
          status: 'APPROVED',
          startDate: { lte: new Date() },
          endDate: { gte: new Date() },
        },
      });
      const pending = await this.prisma.leaveRequest.count({
        where: { companyId, status: 'PENDING' },
      });
      toolCalls.push({
        name: 'leave.snapshot',
        result: { onLeaveToday: onLeave, pending },
      });
      facts.push(
        `Leave: ${onLeave} employees on approved leave today; ${pending} pending requests.`,
      );
    }

    if (
      can('compliance.read') &&
      (lower.includes('iqama') ||
        lower.includes('expir') ||
        lower.includes('compliance') ||
        lower.includes('visa'))
    ) {
      const soon = new Date();
      soon.setDate(soon.getDate() + 60);
      const docs = await this.prisma.complianceDocument.findMany({
        where: {
          companyId,
          expiresAt: { lte: soon },
        },
        include: {
          employee: {
            select: {
              firstNameEn: true,
              lastNameEn: true,
              employeeNumber: true,
            },
          },
        },
        take: 12,
        orderBy: { expiresAt: 'asc' },
      });
      toolCalls.push({
        name: 'compliance.expiring',
        result: { count: docs.length },
      });
      if (!docs.length) {
        facts.push('No compliance documents expiring in the next 60 days.');
      } else {
        facts.push(
          `Expiring documents (60 days):\n${docs
            .map(
              (d) =>
                `- ${d.docType}: ${d.employee?.employeeNumber ?? 'n/a'} ${d.employee?.firstNameEn ?? ''} (expires ${d.expiresAt?.toISOString().slice(0, 10) ?? 'n/a'})`,
            )
            .join('\n')}`,
        );
      }
    }

    if (
      can('knowledge.read') &&
      (lower.includes('policy') ||
        lower.includes('handbook') ||
        lower.includes('procedure') ||
        lower.includes('knowledge'))
    ) {
      const terms = message
        .split(/\W+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 3)
        .slice(0, 6);
      const hits = await this.prisma.knowledgeDocument.findMany({
        where: {
          companyId,
          OR: [
            ...terms.flatMap((term) => [
              { title: { contains: term, mode: 'insensitive' as const } },
              { contentText: { contains: term, mode: 'insensitive' as const } },
            ]),
          ],
        },
        take: 4,
      });
      toolCalls.push({ name: 'knowledge.search', result: { count: hits.length } });
      sources.push(
        ...hits.map((h) => ({
          id: h.id,
          title: h.title,
          version: h.version,
          folder: h.folder,
        })),
      );
      if (hits.length) {
        facts.push(
          hits
            .map(
              (h) =>
                `Policy "${h.title}" (${h.folder}): ${(h.contentText ?? '').slice(0, 500)}`,
            )
            .join('\n\n'),
        );
      } else {
        facts.push('No matching policy documents found for this company.');
      }
    }

    if (can('recruitment.read') && (lower.includes('hire') || lower.includes('recruit') || lower.includes('job'))) {
      const openJobs = await this.prisma.jobOpening.count({
        where: { companyId, status: 'OPEN' },
      });
      toolCalls.push({ name: 'recruitment.open_jobs', result: { openJobs } });
      facts.push(`Open job campaigns: ${openJobs}.`);
    }

    if (can('tickets.read') || can('settings.read')) {
      const openTickets = await this.prisma.supportTicket.count({
        where: { companyId, status: { in: ['Open', 'In Progress'] } },
      }).catch(() => 0);
      if (typeof openTickets === 'number') {
        toolCalls.push({ name: 'tickets.open', result: { openTickets } });
        facts.push(`Open/in-progress support tickets: ${openTickets}.`);
      }
    }

    return { toolCalls, sources, facts };
  }

  private async replyWithOpenAI(message: string, bundle: ToolBundle) {
    const base = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';
    const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
    const context =
      bundle.facts.length > 0
        ? bundle.facts.join('\n')
        : 'No extra company facts were loaded for this question.';

    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content: `${BRAND.aiSystemPrompt}

Use ONLY the company facts provided below. If a number is missing, say you do not have it — never invent headcount, payroll, leave, or compliance data.
Cite policy document titles when answering from knowledge sources.
Keep answers concise and professional (EN or AR matching the user).

COMPANY FACTS:
${context}`,
            },
            { role: 'user', content: message },
          ],
        }),
      });

      if (!res.ok) {
        // Keep the UI useful even when the provider is out of credits / rate-limited
        return `Based on live company data:\n\n${context}`;
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return (
        json.choices?.[0]?.message?.content?.trim() ||
        this.replyLocal(bundle, message)
      );
    } catch (err) {
      return `AI provider unreachable. Live facts:\n${context}\n(${err instanceof Error ? err.message : 'error'})`;
    }
  }

  private replyLocal(bundle: ToolBundle, message: string) {
    if (bundle.facts.length) {
      return `Based on live company data:\n\n${bundle.facts.join('\n\n')}`;
    }
    return `I can help with headcount, leave, Iqama/compliance expiry, policies, recruitment, and tickets for this company. Ask about one of those (configure OPENAI_API_KEY for fuller natural-language answers). Your question: “${message.slice(0, 120)}”`;
  }

  history(user: AuthUser) {
    assertPermission(user, 'ai.use');
    return this.prisma.aiConversation.findMany({
      where: { companyId: requireCompanyId(user), userId: user.userId },
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 50 } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }
}
