const express = require("express");

const {
  createQuotation,
  getQuotations,
  getQuotationById,
} = require("../controllers/quotation.controller");

const authMiddleware = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authMiddleware);

router.post("/", createQuotation);
router.get("/", getQuotations);
router.get("/:id", getQuotationById);

module.exports = router;
