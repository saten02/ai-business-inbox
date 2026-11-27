const { Queue } = require("bullmq");
const { getRedisConnection } = require("../connection");

const FOLLOW_UP_QUEUE_NAME = "follow-ups";

let followUpQueue = null;

const getFollowUpQueue = () => {
  if (followUpQueue) {
    return followUpQueue;
  }

  const connection = getRedisConnection();
  if (!connection) {
    return null;
  }

  followUpQueue = new Queue(FOLLOW_UP_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: "exponential",
        delay: 5000,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });

  followUpQueue.on("error", (error) => {
    console.error("Follow-up queue error:", error.message);
  });

  return followUpQueue;
};

module.exports = {
  FOLLOW_UP_QUEUE_NAME,
  getFollowUpQueue,
};
