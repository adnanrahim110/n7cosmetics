// Top-level routes and legacy redirects take precedence over a collection.
const reservedSlugs = new Set([
  "admin", "api", "feeds", "media", "about", "blogs", "bundles", "cart",
  "checkout", "contact", "newsletter", "official-uk-distributor", "privacy",
  "products", "sale", "shipping-returns", "wishlist", "product", "product-category",
  "home", "contact-us", "privacy-policy", "shipping-and-returns", "buy-5-get-1-free",
]);

export function isCategoryCollectionSlug(value: string): boolean {
  return value.length <= 190 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !reservedSlugs.has(value);
}

export function categoryHref(collectionSlug: string, categorySlug: string): string {
  return `/${collectionSlug}/${categorySlug}`;
}

export function categoriesMatchCollections(
  categoryIds: string[],
  collectionIds: string[],
  categories: Array<{ id: string; collection_id: string }>,
): boolean {
  const parents = new Map(categories.map((category) => [category.id, category.collection_id]));
  const selectedCollections = new Set(collectionIds);
  return categoryIds.every((id) => {
    const parent = parents.get(id);
    return parent !== undefined && selectedCollections.has(parent);
  });
}
