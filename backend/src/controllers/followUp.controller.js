const crypto = require("crypto");

const FollowUp = require("../models/FollowUp");
const Lead = require("../models/Lead");
const Customer = require("../models/Customer");
const { recordAudit } = require("../services/audit.service");
const {
  enqueueFollowUpJob,
} = require("../jobs/producers/followUp.producer");

const requireBusinessId = (req, res) => {
  const businessId = req.user?.businessId;

  if (!businessId) {
    res.status(400).json({
      success: false,
      message: "User is not associated with a business",
    });
    return null;
  }

  return businessId;
};

const createFollowUp = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const { leadId, customerId, scheduledAt, notes } = req.body;

    if (!scheduledAt) {
      return res.status(400).json({
        success: false,
        message: "scheduledAt is required",
      });
    }

    const when = new Date(scheduledAt);
    if (Number.isNaN(when.getTime())) {
      return res.status(400).json({
        success: false,
        message: "scheduledAt must be a valid date",
      });
    }

    if (!leadId && !customerId) {
      return res.status(400).json({
        success: false,
        message: "A leadId or customerId is required",
      });
    }

    let resolvedCustomerId = customerId || null;

    if (leadId) {
      const lead = await Lead.findOne({ _id: leadId, businessId });
      if (!lead) {
        return res.status(404).json({
          success: false,
          message: "Lead not found",
        });
      }
      resolvedCustomerId = resolvedCustomerId || lead.customerId;

      const duplicate = await FollowUp.findOne({
        businessId,
        leadId,
        scheduledAt: when,
        status: { $in: ["pending", "processing"] },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "A follow-up for this lead at that time is already scheduled",
        });
      }
    }

    if (resolvedCustomerId) {
      const customer = await Customer.findOne({
        _id: resolvedCustomerId,
        businessId,
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }
    }

    const jobKey = crypto.randomUUID();

    const followUp = await FollowUp.create({
      businessId,
      leadId: leadId || null,
      customerId: resolvedCustomerId,
      scheduledAt: when,
      status: "pending",
      jobKey,
      notes: typeof notes === "string" ? notes.trim() : "",
      createdBy: req.user.userId,
    });

    const enqueueResult = await enqueueFollowUpJob(followUp);

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "followup.scheduled",
      entityType: "FollowUp",
      entityId: followUp._id,
      meta: {
        scheduledAt: when.toISOString(),
        leadId: leadId || null,
        customerId: resolvedCustomerId,
        queued: Boolean(enqueueResult?.queued),
      },
    });

    await followUp.populate("leadId");
    await followUp.populate("customerId", "name email phone");

    return res.status(201).json({
      success: true,
      message: enqueueResult?.queued
        ? "Follow-up scheduled"
        : "Follow-up saved; queue unavailable (will process when worker/Redis is up)",
      followUp,
      queued: Boolean(enqueueResult?.queued),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Duplicate follow-up detected",
      });
    }

    console.error("Create follow-up error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getFollowUps = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const filter = { businessId };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const followUps = await FollowUp.find(filter)
      .populate("leadId")
      .populate("customerId", "name email phone")
      .sort({ scheduledAt: 1 });

    return res.status(200).json({
      success: true,
      count: followUps.length,
      followUps,
    });
  } catch (error) {
    console.error("Get follow-ups error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const cancelFollowUp = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const followUp = await FollowUp.findOne({
      _id: req.params.id,
      businessId,
    });

    if (!followUp) {
      return res.status(404).json({
        success: false,
        message: "Follow-up not found",
      });
    }

    if (!["pending", "processing"].includes(followUp.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a follow-up with status ${followUp.status}`,
      });
    }

    followUp.status = "cancelled";
    await followUp.save();

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "followup.cancelled",
      entityType: "FollowUp",
      entityId: followUp._id,
      meta: {},
    });

    return res.status(200).json({
      success: true,
      message: "Follow-up cancelled",
      followUp,
    });
  } catch (error) {
    console.error("Cancel follow-up error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  createFollowUp,
  getFollowUps,
  cancelFollowUp,
};
