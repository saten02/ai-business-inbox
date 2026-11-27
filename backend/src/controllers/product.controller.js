const Product = require("../models/Product");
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

const parsePrice = (value) => {
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) {
    return null;
  }
  return price;
};

const parseStock = (value) => {
  const stock = Number(value);
  if (!Number.isFinite(stock) || stock < 0 || !Number.isInteger(stock)) {
    return null;
  }
  return stock;
};

const createProduct = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const { name, price, stock } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Product name is required",
      });
    }

    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) {
      return res.status(400).json({
        success: false,
        message: "Price must be a number greater than or equal to 0",
      });
    }

    const parsedStock = parseStock(stock ?? 0);
    if (parsedStock === null) {
      return res.status(400).json({
        success: false,
        message: "Stock must be a non-negative integer",
      });
    }

    const product = await Product.create({
      name: name.trim(),
      price: parsedPrice,
      stock: parsedStock,
      businessId,
    });

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "product.created",
      entityType: "Product",
      entityId: product._id,
      meta: {
        name: product.name,
        price: product.price,
        stock: product.stock,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    console.error("Create product error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getProducts = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const products = await Product.find({ businessId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get products error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getProductById = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const product = await Product.findOne({
      _id: req.params.id,
      businessId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("Get product error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const updateProduct = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const existing = await Product.findOne({
      _id: req.params.id,
      businessId,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const updates = {};
    const changes = {};

    if (req.body.name !== undefined) {
      if (
        typeof req.body.name !== "string" ||
        !req.body.name.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Product name is required",
        });
      }
      updates.name = req.body.name.trim();
      if (updates.name !== existing.name) {
        changes.name = { from: existing.name, to: updates.name };
      }
    }

    if (req.body.price !== undefined) {
      const parsedPrice = parsePrice(req.body.price);
      if (parsedPrice === null) {
        return res.status(400).json({
          success: false,
          message: "Price must be a number greater than or equal to 0",
        });
      }
      updates.price = parsedPrice;
      if (parsedPrice !== existing.price) {
        changes.price = { from: existing.price, to: parsedPrice };
      }
    }

    if (req.body.stock !== undefined) {
      const parsedStock = parseStock(req.body.stock);
      if (parsedStock === null) {
        return res.status(400).json({
          success: false,
          message: "Stock must be a non-negative integer",
        });
      }
      updates.stock = parsedStock;
      if (parsedStock !== existing.stock) {
        changes.stock = { from: existing.stock, to: parsedStock };
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
    }

    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, businessId },
      updates,
      { new: true, runValidators: true }
    );

    let action = "product.updated";
    if (changes.price && changes.stock) {
      action = "product.price_and_stock_changed";
    } else if (changes.price) {
      action = "product.price_changed";
    } else if (changes.stock) {
      action = "product.stock_changed";
    }

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action,
      entityType: "Product",
      entityId: product._id,
      meta: { changes },
    });

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    console.error("Update product error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const businessId = requireBusinessId(req, res);
    if (!businessId) return;

    const product = await Product.findOneAndDelete({
      _id: req.params.id,
      businessId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await recordAudit({
      businessId,
      userId: req.user.userId,
      action: "product.deleted",
      entityType: "Product",
      entityId: product._id,
      meta: { name: product.name },
    });

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete product error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
