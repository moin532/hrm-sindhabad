-- Phase 4: workflow assignee, leave ledger, notification deliveries (additive / idempotent)

-- Enums
DO $$ BEGIN
  CREATE TYPE "LeaveLedgerEntryType" AS ENUM ('ACCRUAL', 'CARRY_FORWARD', 'ADJUSTMENT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'PUSH');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- WorkflowInstance: assignee + finalized
ALTER TABLE "WorkflowInstance" ADD COLUMN IF NOT EXISTS "assigneeUserId" TEXT;
ALTER TABLE "WorkflowInstance" ADD COLUMN IF NOT EXISTS "assigneeRole" TEXT;
ALTER TABLE "WorkflowInstance" ADD COLUMN IF NOT EXISTS "finalized" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "WorkflowInstance_assigneeUserId_idx" ON "WorkflowInstance"("assigneeUserId");
CREATE INDEX IF NOT EXISTS "WorkflowInstance_companyId_assigneeUserId_idx" ON "WorkflowInstance"("companyId", "assigneeUserId");

DO $$ BEGIN
  ALTER TABLE "WorkflowInstance"
    ADD CONSTRAINT "WorkflowInstance_assigneeUserId_fkey"
    FOREIGN KEY ("assigneeUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AppNotification: template code + user FK
ALTER TABLE "AppNotification" ADD COLUMN IF NOT EXISTS "templateCode" TEXT;

DO $$ BEGIN
  ALTER TABLE "AppNotification"
    ADD CONSTRAINT "AppNotification_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- LeaveLedgerEntry
CREATE TABLE IF NOT EXISTS "LeaveLedgerEntry" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "entryType" "LeaveLedgerEntryType" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "dryRun" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "LeaveLedgerEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LeaveLedgerEntry_companyId_employeeId_leaveTypeId_entryType_periodKey_key"
  ON "LeaveLedgerEntry"("companyId", "employeeId", "leaveTypeId", "entryType", "periodKey");

CREATE INDEX IF NOT EXISTS "LeaveLedgerEntry_companyId_year_idx" ON "LeaveLedgerEntry"("companyId", "year");
CREATE INDEX IF NOT EXISTS "LeaveLedgerEntry_employeeId_year_idx" ON "LeaveLedgerEntry"("employeeId", "year");

DO $$ BEGIN
  ALTER TABLE "LeaveLedgerEntry"
    ADD CONSTRAINT "LeaveLedgerEntry_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LeaveLedgerEntry"
    ADD CONSTRAINT "LeaveLedgerEntry_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LeaveLedgerEntry"
    ADD CONSTRAINT "LeaveLedgerEntry_leaveTypeId_fkey"
    FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- NotificationDelivery
CREATE TABLE IF NOT EXISTS "NotificationDelivery" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "channel" "NotificationChannel" NOT NULL,
    "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "dedupeKey" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "lastAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationDelivery_dedupeKey_key" ON "NotificationDelivery"("dedupeKey");

CREATE INDEX IF NOT EXISTS "NotificationDelivery_status_channel_idx" ON "NotificationDelivery"("status", "channel");
CREATE INDEX IF NOT EXISTS "NotificationDelivery_userId_createdAt_idx" ON "NotificationDelivery"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "NotificationDelivery_companyId_idx" ON "NotificationDelivery"("companyId");

DO $$ BEGIN
  ALTER TABLE "NotificationDelivery"
    ADD CONSTRAINT "NotificationDelivery_notificationId_fkey"
    FOREIGN KEY ("notificationId") REFERENCES "AppNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "NotificationDelivery"
    ADD CONSTRAINT "NotificationDelivery_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "NotificationDelivery"
    ADD CONSTRAINT "NotificationDelivery_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
