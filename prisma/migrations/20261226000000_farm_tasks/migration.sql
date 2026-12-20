CREATE TABLE "FarmTask" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "farmId" INTEGER,
  "cropId" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "notes" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "startDate" TEXT NOT NULL,
  "dueDate" TEXT NOT NULL,
  "startTime" TEXT NOT NULL,
  "endTime" TEXT NOT NULL,
  "timeZone" TEXT NOT NULL,
  "priority" TEXT NOT NULL,
  "color" TEXT,
  "recurrence" TEXT NOT NULL DEFAULT 'NONE',
  "repeatInterval" INTEGER NOT NULL DEFAULT 1,
  "repeatUntil" TEXT,
  "reminderMinutes" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FarmTask_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FarmTask_interval_check" CHECK ("repeatInterval" BETWEEN 1 AND 365),
  CONSTRAINT "FarmTask_reminder_check" CHECK ("reminderMinutes" IS NULL OR "reminderMinutes" BETWEEN 0 AND 10080)
);
CREATE TABLE "TaskOccurrence" (
  "taskId" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  CONSTRAINT "TaskOccurrence_pkey" PRIMARY KEY ("taskId", "date")
);
CREATE TABLE "TaskAlert" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaskAlert_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FarmTask_userId_startDate_idx" ON "FarmTask"("userId", "startDate");
CREATE INDEX "FarmTask_userId_farmId_idx" ON "FarmTask"("userId", "farmId");
CREATE UNIQUE INDEX "TaskAlert_taskId_date_kind_key" ON "TaskAlert"("taskId", "date", "kind");
CREATE INDEX "TaskAlert_taskId_createdAt_idx" ON "TaskAlert"("taskId", "createdAt");
ALTER TABLE "FarmTask" ADD CONSTRAINT "FarmTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FarmTask" ADD CONSTRAINT "FarmTask_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FarmTask" ADD CONSTRAINT "FarmTask_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TaskOccurrence" ADD CONSTRAINT "TaskOccurrence_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "FarmTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskAlert" ADD CONSTRAINT "TaskAlert_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "FarmTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
