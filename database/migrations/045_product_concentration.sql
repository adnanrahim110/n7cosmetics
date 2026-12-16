ALTER TABLE products
  ADD COLUMN show_concentration TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN concentration_percentage DECIMAL(5,2) NULL DEFAULT NULL
    CHECK (concentration_percentage BETWEEN 0 AND 100);

-- Preserve the existing tag and product edit timestamps during the one-time backfill.
UPDATE products p
INNER JOIN product_collections pc ON pc.product_id = p.id
INNER JOIN collections c ON c.id = pc.collection_id AND c.slug = 'recreations'
SET p.show_concentration = 1, p.updated_at = p.updated_at
WHERE p.product_type = 'STANDARD';
