const Lead = require("../models/Lead");
const { recordAudit } = require("../services/audit.service");

const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "won",
  "lost",
];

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

const getLeads = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const filter = { businessId };

    if (req.query.status) {
      if (!LEAD_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: `Status must be one of: ${LEAD_STATUSES.join(", ")}`,
        });
      }
      filter.status = req.query.status;
    }

    const leads = await Lead.find(filter)
      .populate("customerId", "name email phone")
      .populate("productId", "name price stock")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: leads.length,
      leads,
    });
  } catch (error) {
    console.error("Get leads error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getLeadById = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const lead = await Lead.findOne({
      _id: req.params.id,
      businessId,
    })
      .populate("customerId", "name email phone")
      .populate("productId", "name price stock");

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    return res.status(200).json({
      success: true,
      lead,
    });
  } catch (error) {
    console.error("Get lead error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const updateLeadStatus = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const { status } = req.body;

    if (!status || !LEAD_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${LEAD_STATUSES.join(", ")}`,
      });
    }

    const existing = await Lead.findOne({
      _id: req.params.id,
      businessId,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const previousStatus = existing.status;

    existing.status = status;
    await existing.save();

    await existing.populate("customerId", "name email phone");
    await existing.populate("productId", "name price stock");

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "lead.status_changed",
      entityType: "Lead",
      entityId: existing._id,
      meta: {
        from: previousStatus,
        to: status,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Lead status updated",
      lead: existing,
    });
  } catch (error) {
    console.error("Update lead status error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getLeads,
  getLeadById,
  updateLeadStatus,
  LEAD_STATUSES,
};
