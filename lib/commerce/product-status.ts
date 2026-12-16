export const editableProductStatuses = ["DRAFT", "COMING_SOON", "ACTIVE"] as const;
export const productStatuses = [...editableProductStatuses, "ARCHIVED"] as const;
export type EditableProductStatus = (typeof editableProductStatuses)[number];
export type ProductStatus = (typeof productStatuses)[number];

export const productStatusLabels: Record<ProductStatus, string> = {
  DRAFT: "Draft",
  COMING_SOON: "Coming Soon",
  ACTIVE: "Active",
  ARCHIVED: "Archived",
};

// For browsing only. Orders, bundle components and shopping feeds require ACTIVE.
export const visibleProductSql =
  "(p.status = 'ACTIVE' OR (p.status = 'COMING_SOON' AND p.product_type = 'STANDARD'))";

export function requiresLaunchStock(previous: ProductStatus | undefined, next: ProductStatus) {
  return previous === "COMING_SOON" && next === "ACTIVE";
}
