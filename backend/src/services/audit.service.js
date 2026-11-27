const AuditLog = require("../models/AuditLog");

/**
 * Persist an audit event. Never include passwords, JWTs, or API keys in meta.
 * Failures are logged and do not throw so callers stay non-blocking.
 */
const recordAudit = async ({
  businessId,
  userId = null,
  action,
  entityType,
  entityId = null,
  meta = {},
}) => {
  try {
    if (!businessId || !action || !entityType) {
      return;
    }

    await AuditLog.create({
      businessId,
      userId,
      action,
      entityType,
      entityId,
      meta,
    });
  } catch (error) {
    console.error("Audit log error:", error.message);
  }
};

module.exports = {
  recordAudit,
};
