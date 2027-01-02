import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  allergenLabels,
  allergens,
  productSchema,
  type Allergen,
  type ProductInput,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import formStyles from "../staff/Staff.module.scss";
import styles from "./Compliance.module.scss";
import type { Product } from "./complianceApi";
import { Spinner } from "../../components/Spinner";

const queryKey = ["products"];

// Everyone can read it and filter by "free from". Managers can change it.
export function AllergensPage() {
  const { data: me } = useMe();
  const canEdit = me?.memberships.some(({ role }) => role !== "STAFF") ?? false;
  const [freeFrom, setFreeFrom] = useState<Allergen[]>([]);
  const queryClient = useQueryClient();

  const { data: products, isPending, error } = useQuery({
    queryKey,
    queryFn: () => api<Product[]>("/products"),
  });

  const update = useMutation({
    mutationFn: (product: Product) =>
      api<Product>(`/products/${product.id}`, {
        method: "PUT",
        body: {
          name: product.name,
          category: product.category ?? undefined,
          allergens: product.allergens,
        },
      }),
    onSuccess: (updated) =>
      queryClient.setQueryData<Product[]>(queryKey, (list) =>
        list?.map((product) => (product.id === updated.id ? updated : product)),
      ),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api<void>(`/products/${id}`, { method: "DELETE" }),
    onSuccess: (_result, id) =>
      queryClient.setQueryData<Product[]>(queryKey, (list) => list?.filter((product) => product.id !== id)),
  });

  function toggleAllergen(product: Product, allergen: Allergen) {
    const has = product.allergens.includes(allergen);
    update.mutate({
      ...product,
      allergens: has
        ? product.allergens.filter((item) => item !== allergen)
        : allergens.filter((item) => item === allergen || product.allergens.includes(item)),
    });
  }

  const shown = (products ?? []).filter((product) =>
    freeFrom.every((allergen) => !product.allergens.includes(allergen)),
  );

  return (
    <>
      <TitleRow>
        <BackButton fallback="/" />
        <h1 className={styles.title}>Allergen register</h1>
      </TitleRow>
      <p className={styles.muted}>
        The same products are sold at every venue. Always check the label before answering a
        customer.
      </p>

      <fieldset className={styles.filter}>
        <legend>Show products free from</legend>
        {allergens.map((allergen) => (
          <label key={allergen}>
            <input
              type="checkbox"
              checked={freeFrom.includes(allergen)}
              onChange={(event) =>
                setFreeFrom((current) =>
                  event.target.checked
                    ? [...current, allergen]
                    : current.filter((item) => item !== allergen),
                )
              }
            />
            {allergenLabels[allergen]}
          </label>
        ))}
      </fieldset>

      {isPending && <Spinner label="Loading products..." />}
      {error && <p role="alert">{error.message}</p>}

      {products && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <caption className={styles.srOnly}>
              Allergens in each product{freeFrom.length > 0 && ", filtered"}
            </caption>
            <thead>
              <tr>
                <th scope="col">Product</th>
                {allergens.map((allergen) => (
                  <th key={allergen} scope="col" className={styles.centre}>
                    {allergenLabels[allergen]}
                  </th>
                ))}
                {canEdit && (
                  <th scope="col">
                    <span className={styles.srOnly}>Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {shown.map((product) => (
                <tr key={product.id}>
                  <th scope="row">
                    {product.name}
                    {product.category && <span className={styles.muted}> · {product.category}</span>}
                  </th>
                  {allergens.map((allergen) => {
                    const contains = product.allergens.includes(allergen);
                    return (
                      <td key={allergen} className={styles.centre}>
                        {canEdit ? (
                          <input
                            type="checkbox"
                            checked={contains}
                            disabled={update.isPending}
                            onChange={() => toggleAllergen(product, allergen)}
                            aria-label={`${product.name} contains ${allergenLabels[allergen]}`}
                          />
                        ) : contains ? (
                          <span className={styles.contains}>
                            ●<span className={styles.srOnly}> contains</span>
                          </span>
                        ) : (
                          <span className={styles.srOnly}>free from</span>
                        )}
                      </td>
                    );
                  })}
                  {canEdit && (
                    <td>
                      <button
                        type="button"
                        className={styles.linkButton}
                        onClick={() => {
                          if (window.confirm(`Remove ${product.name} from the register?`)) {
                            remove.mutate(product.id);
                          }
                        }}
                      >
                        Remove<span className={styles.srOnly}> {product.name}</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className={styles.empty}>No products match.</p>}
        </div>
      )}

      {(update.error ?? remove.error) && (
        <p role="alert" className={formStyles.error}>
          {(update.error ?? remove.error)?.message}
        </p>
      )}

      {canEdit && <AddProductForm />}
    </>
  );
}

function AddProductForm() {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: { name: "", category: "", allergens: [] },
  });

  const add = useMutation({
    mutationFn: (input: ProductInput) => api<Product>("/products", { method: "POST", body: input }),
    onSuccess: (created) => {
      queryClient.setQueryData<Product[]>(queryKey, (list) =>
        [...(list ?? []), created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      reset();
    },
  });

  return (
    <section className={styles.card} aria-labelledby="add-product-heading">
      <h2 id="add-product-heading">Add a product</h2>
      <form
        className={formStyles.form}
        onSubmit={handleSubmit((input) => add.mutate(input))}
        noValidate
      >
        <div className={formStyles.field}>
          <label htmlFor="product-name">Name</label>
          <input
            id="product-name"
            {...register("name")}
            aria-invalid={errors.name ? true : undefined}
          />
          {errors.name && <p className={formStyles.error}>{errors.name.message}</p>}
        </div>

        <div className={formStyles.field}>
          <label htmlFor="product-category">Category (optional)</label>
          <input id="product-category" {...register("category")} />
        </div>

        <fieldset className={styles.filter}>
          <legend>Contains</legend>
          {allergens.map((allergen) => (
            <label key={allergen}>
              <input type="checkbox" value={allergen} {...register("allergens")} />
              {allergenLabels[allergen]}
            </label>
          ))}
        </fieldset>

        {add.isError && (
          <p role="alert" className={formStyles.error}>
            {add.error.message}
          </p>
        )}

        <button type="submit" disabled={add.isPending}>
          {add.isPending ? "Adding..." : "Add product"}
        </button>
      </form>
    </section>
  );
}
