const Quotation = require("../models/Quotation");
const Product = require("../models/Product");
const Customer = require("../models/Customer");
const Lead = require("../models/Lead");
const { recordAudit } = require("../services/audit.service");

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

const createQuotation = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const { customerId, leadId, items, status } = req.body;

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message: "Customer is required",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product item is required",
      });
    }

    const customer = await Customer.findOne({
      _id: customerId,
      businessId,
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    if (leadId) {
      const lead = await Lead.findOne({ _id: leadId, businessId });
      if (!lead) {
        return res.status(404).json({
          success: false,
          message: "Lead not found",
        });
      }
    }

    const snapshotItems = [];
    let subtotal = 0;

    for (const item of items) {
      const quantity = Number(item.quantity);

      if (
        !item.productId ||
        !Number.isFinite(quantity) ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Each item needs a productId and a positive integer quantity",
        });
      }

      const product = await Product.findOne({
        _id: item.productId,
        businessId,
      });

      if (!product) {
        return res.status(404).json({
          success: false,
          message: `Product not found: ${item.productId}`,
        });
      }

      const lineTotal = product.price * quantity;
      subtotal += lineTotal;

      snapshotItems.push({
        productId: product._id,
        name: product.name,
        unitPrice: product.price,
        quantity,
        lineTotal,
      });
    }

    const allowedStatus = ["draft", "sent", "accepted", "rejected"];
    const quoteStatus =
      status && allowedStatus.includes(status) ? status : "draft";

    const quotation = await Quotation.create({
      businessId,
      customerId,
      leadId: leadId || null,
      items: snapshotItems,
      subtotal,
      total: subtotal,
      status: quoteStatus,
      createdBy: req.user.userId,
    });

    await quotation.populate("customerId", "name email phone");
    await quotation.populate("leadId");

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "quotation.created",
      entityType: "Quotation",
      entityId: quotation._id,
      meta: {
        customerId,
        leadId: leadId || null,
        total: quotation.total,
        itemCount: snapshotItems.length,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Quotation created successfully",
      quotation,
    });
  } catch (error) {
    console.error("Create quotation error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getQuotations = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const quotations = await Quotation.find({ businessId })
      .populate("customerId", "name email phone")
      .populate("leadId")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: quotations.length,
      quotations,
    });
  } catch (error) {
    console.error("Get quotations error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getQuotationById = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const quotation = await Quotation.findOne({
      _id: req.params.id,
      businessId,
    })
      .populate("customerId", "name email phone")
      .populate("leadId");

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found",
      });
    }

    return res.status(200).json({
      success: true,
      quotation,
    });
  } catch (error) {
    console.error("Get quotation error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  createQuotation,
  getQuotations,
  getQuotationById,
};
