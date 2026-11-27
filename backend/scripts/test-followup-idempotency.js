/**
 * Verifies follow-up worker processing is idempotent without Redis.
 */
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const FollowUp = require("../src/models/FollowUp");
const Notification = require("../src/models/Notification");
const Business = require("../src/models/Business");
const User = require("../src/models/User");
const Customer = require("../src/models/Customer");
const { processFollowUpJob } = require("../src/jobs/workers/followUp.worker");

const run = async () => {
  await connectDB();

  const stamp = Date.now();
  const user = await User.create({
    name: "Idempotency Tester",
    email: `idem-${stamp}@example.com`,
    passwordHash: "not-used",
    role: "owner",
  });

  const business = await Business.create({
    name: `Idem Biz ${stamp}`,
    email: user.email,
    ownerId: user._id,
  });

  user.businessId = business._id;
  await user.save();

  const customer = await Customer.create({
    name: "Idem Customer",
    businessId: business._id,
  });

  const followUp = await FollowUp.create({
    businessId: business._id,
    customerId: customer._id,
    scheduledAt: new Date(),
    status: "pending",
    jobKey: `idem-${stamp}`,
    notes: "idempotency check",
    createdBy: user._id,
  });

  const job = {
    data: {
      followUpId: followUp._id.toString(),
      businessId: business._id.toString(),
      jobKey: followUp.jobKey,
    },
  };

  const first = await processFollowUpJob(job);
  const second = await processFollowUpJob(job);

  const notifications = await Notification.countDocuments({
    relatedId: followUp._id,
    type: "followup_due",
  });

  const updated = await FollowUp.findById(followUp._id);

  console.log({
    first,
    second,
    notificationCount: notifications,
    followUpStatus: updated.status,
  });

  if (!first.completed) {
    throw new Error("First processing should complete");
  }

  if (!second.skipped) {
    throw new Error("Second processing should skip");
  }

  if (notifications !== 1) {
    throw new Error(`Expected 1 notification, got ${notifications}`);
  }

  if (updated.status !== "completed") {
    throw new Error("Follow-up should be completed");
  }

  console.log("OK follow-up idempotency");
  await mongoose.connection.close();
};

run().catch(async (error) => {
  console.error("FAIL:", error.message);
  try {
    await mongoose.connection.close();
  } catch {
    // ignore
  }
  process.exit(1);
});
