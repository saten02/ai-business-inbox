const mongoose = require("mongoose");

const followUpSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },

    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lead",
      default: null,
      index: true,
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },

    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },

    jobKey: {
      type: String,
      required: true,
      unique: true,
    },

    processedAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

followUpSchema.index(
  { businessId: 1, leadId: 1, scheduledAt: 1 },
  {
    unique: true,
    partialFilterExpression: {
      leadId: { $type: "objectId" },
      status: { $in: ["pending", "processing"] },
    },
  }
);

module.exports = mongoose.model("FollowUp", followUpSchema);
