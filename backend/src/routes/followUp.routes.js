const express = require("express");

const {
  createFollowUp,
  getFollowUps,
  cancelFollowUp,
} = require("../controllers/followUp.controller");

const authMiddleware = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authMiddleware);

router.post("/", createFollowUp);
router.get("/", getFollowUps);
router.patch("/:id/cancel", cancelFollowUp);

module.exports = router;
