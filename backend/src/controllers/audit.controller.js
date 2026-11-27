const AuditLog = require("../models/AuditLog");

const getAuditLogs = async (req, res) => {
  try {
    const businessId = req.user?.businessId;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: "User is not associated with a business",
      });
    }

    const limit = Math.min(
      Math.max(Number(req.query.limit) || 50, 1),
      200
    );

    const logs = await AuditLog.find({ businessId })
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.status(200).json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    console.error("Get audit logs error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getAuditLogs,
};
