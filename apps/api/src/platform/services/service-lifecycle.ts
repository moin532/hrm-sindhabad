import { BadRequestException } from '@nestjs/common';
import { ServiceRequestStatus } from '../../generated/prisma';

/** Allowed transitions for the unified service request engine. */
export const SERVICE_TRANSITIONS: Record<
  ServiceRequestStatus,
  ServiceRequestStatus[]
> = {
  DRAFT: ['SUBMITTED', 'CANCELED'],
  SUBMITTED: [
    'UNDER_VALIDATION',
    'AWAITING_APPROVAL',
    'CLARIFICATION_REQUIRED',
    'WITHDRAWN',
    'CANCELED',
  ],
  UNDER_VALIDATION: [
    'AWAITING_APPROVAL',
    'CLARIFICATION_REQUIRED',
    'REJECTED',
    'WITHDRAWN',
  ],
  CLARIFICATION_REQUIRED: ['SUBMITTED', 'UNDER_VALIDATION', 'WITHDRAWN', 'CANCELED'],
  AWAITING_APPROVAL: [
    'APPROVED',
    'REJECTED',
    'CLARIFICATION_REQUIRED',
    'ESCALATED',
    'WITHDRAWN',
  ],
  APPROVED: ['ASSIGNED_FOR_FULFILLMENT', 'IN_PROGRESS', 'FULFILLED', 'COMPLETED'],
  REJECTED: ['REOPENED', 'CANCELED'],
  WITHDRAWN: ['DRAFT', 'REOPENED'],
  ASSIGNED_FOR_FULFILLMENT: ['IN_PROGRESS', 'ESCALATED', 'CANCELED'],
  IN_PROGRESS: ['FULFILLED', 'CLARIFICATION_REQUIRED', 'ESCALATED', 'CANCELED'],
  FULFILLED: ['ACK_PENDING', 'COMPLETED'],
  ACK_PENDING: ['COMPLETED', 'REOPENED'],
  COMPLETED: ['REOPENED'],
  CANCELED: ['REOPENED'],
  REOPENED: ['UNDER_VALIDATION', 'AWAITING_APPROVAL', 'DRAFT'],
  ESCALATED: ['AWAITING_APPROVAL', 'ASSIGNED_FOR_FULFILLMENT', 'IN_PROGRESS', 'REJECTED'],
};

export function assertTransition(
  from: ServiceRequestStatus,
  to: ServiceRequestStatus,
) {
  const allowed = SERVICE_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Invalid status transition: ${from} → ${to}`,
    );
  }
}
