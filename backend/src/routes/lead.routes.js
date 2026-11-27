const express = require("express");

const {
  getLeads,
  getLeadById,
  updateLeadStatus,
} = require("../controllers/lead.controller");

const authMiddleware = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authMiddleware);

router.get("/", getLeads);
router.get("/:id", getLeadById);
router.patch("/:id/status", updateLeadStatus);

module.exports = router;
