import { productSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth, requireRoleAnywhere } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { createProduct, deleteProduct, listProducts, updateProduct } from "./allergens.service.js";

export const allergensRouter = Router();

// Everyone can read the register: front of house staff answer customers' allergy questions
allergensRouter.get("/products", requireAuth, async (_req, res) => {
  res.json(await listProducts());
});

// Managers (of any venue) and admins keep it up to date
allergensRouter.post(
  "/products",
  requireAuth,
  requireRoleAnywhere("MANAGER"),
  validate(productSchema),
  async (req, res) => {
    const product = await createProduct(req.body);

    if (!product) {
      res.status(409).json({ error: "There's already a product with that name" });
      return;
    }

    res.status(201).json(product);
  },
);

allergensRouter.put(
  "/products/:id",
  requireAuth,
  requireRoleAnywhere("MANAGER"),
  validate(productSchema),
  async (req, res) => {
    const result = await updateProduct(req.params.id, req.body);

    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json(result.product);
  },
);

allergensRouter.delete(
  "/products/:id",
  requireAuth,
  requireRoleAnywhere("MANAGER"),
  async (req, res) => {
    if (!(await deleteProduct(req.params.id))) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.status(204).end();
  },
);
