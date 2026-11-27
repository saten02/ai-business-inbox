const { Worker } = require("bullmq");
const FollowUp = require("../../models/FollowUp");
const Notification = require("../../models/Notification");
const { recordAudit } = require("../../services/audit.service");
const { getRedisConnection } = require("../connection");
const { FOLLOW_UP_QUEUE_NAME } = require("../queues/followUp.queue");

const processFollowUpJob = async (job) => {
  const { followUpId, businessId, jobKey } = job.data || {};

  if (!followUpId || !businessId) {
    throw new Error("Invalid follow-up job payload");
  }

  const followUp = await FollowUp.findOne({
    _id: followUpId,
    businessId,
  });

  if (!followUp) {
    console.warn(`Follow-up ${followUpId} not found; skipping`);
    return { skipped: true, reason: "not_found" };
  }

  if (jobKey && followUp.jobKey !== jobKey) {
    console.warn(`Follow-up ${followUpId} jobKey mismatch; skipping`);
    return { skipped: true, reason: "job_key_mismatch" };
  }

  if (["completed", "cancelled"].includes(followUp.status)) {
    return { skipped: true, reason: `already_${followUp.status}` };
  }

  // Idempotent claim: only one worker moves pending -> processing
  const claimed = await FollowUp.findOneAndUpdate(
    {
      _id: followUpId,
      businessId,
      status: "pending",
    },
    {
      $set: { status: "processing" },
    },
    { returnDocument: "after" }
  );

  if (!claimed) {
    const current = await FollowUp.findById(followUpId);
    if (current && current.status === "completed") {
      return { skipped: true, reason: "already_completed" };
    }
    if (current && current.status === "cancelled") {
      return { skipped: true, reason: "cancelled" };
    }
    // Another worker may be processing; avoid duplicate side effects
    return { skipped: true, reason: "not_claimable" };
  }

  const title = "Follow-up due";
  const bodyParts = ["A scheduled follow-up is due."];

  if (claimed.notes) {
    bodyParts.push(claimed.notes);
  }

  const notification = await Notification.create({
    businessId: claimed.businessId,
    userId: claimed.createdBy || null,
    type: "followup_due",
    title,
    body: bodyParts.join(" "),
    relatedType: "FollowUp",
    relatedId: claimed._id,
    read: false,
  });

  claimed.status = "completed";
  claimed.processedAt = new Date();
  await claimed.save();

  await recordAudit({
    businessId: claimed.businessId,
    userId: claimed.createdBy,
    action: "followup.completed",
    entityType: "FollowUp",
    entityId: claimed._id,
    meta: {
      notificationId: notification._id.toString(),
    },
  });

  return {
    completed: true,
    followUpId: claimed._id.toString(),
    notificationId: notification._id.toString(),
  };
};

const startFollowUpWorker = () => {
  const connection = getRedisConnection();

  if (!connection) {
    throw new Error(
      "Redis is not configured. Set REDIS_URL or REDIS_HOST to run the worker."
    );
  }

  const worker = new Worker(
    FOLLOW_UP_QUEUE_NAME,
    async (job) => processFollowUpJob(job),
    {
      connection,
      concurrency: 5,
    }
  );

  worker.on("completed", (job) => {
    console.log(`Follow-up job ${job.id} completed`);
  });

  worker.on("failed", async (job, error) => {
    console.error(
      `Follow-up job ${job?.id} failed:`,
      error.message
    );

    const followUpId = job?.data?.followUpId;
    if (!followUpId) return;

    try {
      await FollowUp.findOneAndUpdate(
        {
          _id: followUpId,
          status: { $in: ["pending", "processing"] },
        },
        {
          $set: {
            status:
              job.attemptsMade >= (job.opts.attempts || 1)
                ? "failed"
                : "pending",
          },
        }
      );
    } catch (updateError) {
      console.error(
        "Failed to update follow-up after job failure:",
        updateError.message
      );
    }
  });

  worker.on("error", (error) => {
    console.error("Follow-up worker error:", error.message);
  });

  return worker;
};

module.exports = {
  processFollowUpJob,
  startFollowUpWorker,
};
