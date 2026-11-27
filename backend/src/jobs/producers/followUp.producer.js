const { getFollowUpQueue } = require("../queues/followUp.queue");

/**
 * Best-effort enqueue. MongoDB remains the source of truth.
 * Returns { queued: boolean } and never throws for Redis failures.
 */
const enqueueFollowUpJob = async (followUp) => {
  try {
    const queue = getFollowUpQueue();

    if (!queue) {
      console.warn(
        "Redis not configured; follow-up saved without queue job"
      );
      return { queued: false, reason: "redis_not_configured" };
    }

    const delay = Math.max(
      0,
      new Date(followUp.scheduledAt).getTime() - Date.now()
    );

    await queue.add(
      "process-follow-up",
      {
        followUpId: followUp._id.toString(),
        businessId: followUp.businessId.toString(),
        jobKey: followUp.jobKey,
      },
      {
        jobId: followUp.jobKey,
        delay,
      }
    );

    return { queued: true };
  } catch (error) {
    console.error("Enqueue follow-up failed:", error.message);
    return { queued: false, reason: error.message };
  }
};

module.exports = {
  enqueueFollowUpJob,
};
