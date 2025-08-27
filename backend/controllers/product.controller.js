import Product from "../models/product.model.js";
import cloudinary from "../config/cloudinary.js";
import fs from "fs";

// 🔧 Helper pour supprimer les fichiers temporaires
const deleteTempFiles = (files) => {
  if (files) {
    if (Array.isArray(files)) {
      files.forEach(file => fs.unlinkSync(file.path));
    } else {
      fs.unlinkSync(files.path);
    }
  }
};

// ✅ Créer un nouveau produit (fusion v1 + v2)
export const createProduct = async (req, res) => {
  try {
    const {
      SKU, name, description, price,
      category, color, size, brand, isFeatured
    } = req.body;

    let imageProductUrl = null;
    let imageDescriptionUrl = null;

    // Upload image produit
    if (req.files?.imageProduct) {
      const result = await cloudinary.uploader.upload(req.files.imageProduct[0].path, {
        folder: "products",
      });
      imageProductUrl = result.secure_url;
    }

    // Upload image description
    if (req.files?.imageDescription) {
      const result = await cloudinary.uploader.upload(req.files.imageDescription[0].path, {
        folder: "products/descriptions",
      });
      imageDescriptionUrl = result.secure_url;
    }

    // 🔧 Supprimer fichiers temporaires
    deleteTempFiles(req.files?.imageProduct);
    deleteTempFiles(req.files?.imageDescription);

    const newProduct = new Product({
      SKU,
      name,
      description,
      price,
      imageProduct: imageProductUrl,
      imageDescription: imageDescriptionUrl,
      category,
      color,
      size,
      brand,
      isFeatured: isFeatured || false,
    });

    const savedProduct = await newProduct.save();
    res.status(201).json(savedProduct);
  } catch (error) {
    deleteTempFiles(req.files?.imageProduct);
    deleteTempFiles(req.files?.imageDescription);
    res.status(400).json({ message: error.message });
  }
};

// ✅ Obtenir tous les produits (fusion v1 + v2)
export const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    // v2 : renvoie directement le tableau (plus simple que l’objet inutile de v1)
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Obtenir un produit par ID
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Obtenir un produit par SKU
export const getProductBySKU = async (req, res) => {
  try {
    const product = await Product.findOne({ SKU: req.params.sku.toUpperCase() });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Modifier un produit
export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findOne({ SKU: req.params.SKU });
    if (!product) return res.status(404).json({ message: "Product not found" });

    const updates = req.body;
    let imageProductUrl = product.imageProduct;
    let imageDescriptionUrl = product.imageDescription;

    // Upload nouvelle image produit
    if (req.files?.imageProduct) {
      const result = await cloudinary.uploader.upload(req.files.imageProduct[0].path, {
        folder: "products",
      });
      imageProductUrl = result.secure_url;
    }

    // Upload nouvelle image description
    if (req.files?.imageDescription) {
      const result = await cloudinary.uploader.upload(req.files.imageDescription[0].path, {
        folder: "products/descriptions",
      });
      imageDescriptionUrl = result.secure_url;
    }

    // Mise à jour des champs sauf images
    Object.keys(updates).forEach(key => {
      if (key !== "imageProduct" && key !== "imageDescription") {
        product[key] = updates[key];
      }
    });

    product.imageProduct = imageProductUrl;
    product.imageDescription = imageDescriptionUrl;

    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (error) {
    deleteTempFiles(req.files?.imageProduct);
    deleteTempFiles(req.files?.imageDescription);
    res.status(400).json({ message: error.message });
  }
};

// ✅ Activer/désactiver un produit
export const toggleProductActive = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    product.isFeatured = !product.isFeatured;
    const updatedProduct = await product.save();

    res.json({
      ...updatedProduct._doc,
      message: `Produit ${updatedProduct.isFeatured ? "activé" : "désactivé"} avec succès`
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// ✅ Supprimer un produit
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findOne({ SKU: req.params.SKU });
    if (!product) return res.status(404).json({ message: "Product not found" });

    // Suppression des images Cloudinary
    if (product.imageProduct) {
      const publicId = product.imageProduct.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(`products/${publicId}`);
    }

    if (product.imageDescription) {
      const publicId = product.imageDescription.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(`products/descriptions/${publicId}`);
    }

    await Product.deleteOne({ SKU: req.params.SKU });
    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Produits en vedette
export const getFeaturedProducts = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 8;
    const products = await Product.find({ isFeatured: true, isActive: true })
      .limit(limit)
      .sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Produits par catégorie
export const getProductsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const { page = 1, limit = 10, sort } = req.query;

    const sortOptions = {};
    if (sort) {
      const [field, order] = sort.split(":");
      sortOptions[field] = order === "desc" ? -1 : 1;
    }

    const products = await Product.find({ category, isActive: true })
      .sort(sortOptions)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Product.countDocuments({ category, isActive: true });

    res.json({
      products,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Recherche de produits
export const searchProducts = async (req, res) => {
  try {
    const { query } = req.query;
    const products = await Product.find({
      $or: [
        { name: { $regex: query, $options: "i" } },
        { description: { $regex: query, $options: "i" } },
        { category: { $regex: query, $options: "i" } },
        { brand: { $regex: query, $options: "i" } }
      ],
      isActive: true
    }).limit(10);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Compter les produits (ajout v1)
export const getProductCount = async (req, res) => {
  try {
    const count = await Product.countDocuments();
    res.json({ totalProducts: count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
