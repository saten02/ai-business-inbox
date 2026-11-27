const Notification = require("../models/Notification");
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

const getNotifications = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const filter = {
      businessId,
      $or: [
        { userId: null },
        { userId: req.user.userId },
      ],
    };

    if (req.query.unread === "true") {
      filter.read = false;
    }

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);

    const unreadCount = await Notification.countDocuments({
      businessId,
      read: false,
      $or: [{ userId: null }, { userId: req.user.userId }],
    });

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error("Get notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        businessId,
        $or: [{ userId: null }, { userId: req.user.userId }],
        read: false,
      },
      {
        $set: {
          read: true,
          readAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!notification) {
      const existing = await Notification.findOne({
        _id: req.params.id,
        businessId,
        $or: [{ userId: null }, { userId: req.user.userId }],
      });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Notification not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Notification already read",
        notification: existing,
      });
    }

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "notification.marked_read",
      entityType: "Notification",
      entityId: notification._id,
      meta: {},
    });

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      notification,
    });
  } catch (error) {
    console.error("Mark notification read error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const result = await Notification.updateMany(
      {
        businessId,
        read: false,
        $or: [{ userId: null }, { userId: req.user.userId }],
      },
      {
        $set: {
          read: true,
          readAt: new Date(),
        },
      }
    );

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "notification.marked_all_read",
      entityType: "Notification",
      entityId: null,
      meta: { modifiedCount: result.modifiedCount },
    });

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
