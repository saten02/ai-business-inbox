const express = require("express");

const { getAuditLogs } = require("../controllers/audit.controller");
const authMiddleware = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authMiddleware);

router.get("/", getAuditLogs);

module.exports = router;
