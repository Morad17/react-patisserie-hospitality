import type { ProductInput } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

const productFields = { id: true, name: true, category: true, allergens: true } as const;

export async function listProducts() {
  return prisma.product.findMany({ select: productFields, orderBy: { name: "asc" } });
}

// Names must be unique, ignoring capitals ("Croissant" and "croissant" are the same product)
async function nameTaken(name: string, exceptId?: string) {
  const existing = await prisma.product.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, id: exceptId ? { not: exceptId } : undefined },
    select: { id: true },
  });

  return existing !== null;
}

export async function createProduct(input: ProductInput) {
  if (await nameTaken(input.name)) return null;

  return prisma.product.create({
    data: { name: input.name, category: input.category || null, allergens: input.allergens },
    select: productFields,
  });
}

type Product = Awaited<ReturnType<typeof listProducts>>[number];
type UpdateResult = { product: Product } | { status: 404 | 409; error: string };

export async function updateProduct(id: string, input: ProductInput): Promise<UpdateResult> {
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!product) return { status: 404, error: "Product not found" } as const;

  if (await nameTaken(input.name, id)) {
    return { status: 409, error: "There's already a product with that name" } as const;
  }

  return {
    product: await prisma.product.update({
      where: { id },
      data: { name: input.name, category: input.category || null, allergens: input.allergens },
      select: productFields,
    }),
  };
}

export async function deleteProduct(id: string) {
  const { count } = await prisma.product.deleteMany({ where: { id } });
  return count > 0;
}
