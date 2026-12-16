-- Sales and sale_products have been independent since migration 012.
-- Do not delete products, campaigns, sale:* sections or the /sale navigation item.
START TRANSACTION;
DELETE FROM page_sections WHERE page_key = 'collection-page:sale';
DELETE FROM collections WHERE slug = 'sale';

-- Collection content follows the record even when its storefront URL changes.
UPDATE page_sections ps
JOIN collections c ON ps.page_key = CONCAT('collection-page:', c.slug)
SET ps.page_key = CONCAT('collection:', c.id), ps.updated_at = ps.updated_at;

-- Carry over the live metadata only where the original seed defaults remain.
UPDATE collections SET
  seo_title = CASE
    WHEN slug = 'premium-collection' AND (seo_title IS NULL OR BINARY seo_title = 'Premium Collection | N7 Cosmetics')
      THEN 'Premium Fragrance Collection | N7 Cosmetics'
    WHEN slug = 'recreations' AND (seo_title IS NULL OR BINARY seo_title = 'Recreations | N7 Cosmetics')
      THEN 'Fragrance Recreations | N7 Cosmetics'
    ELSE seo_title END,
  seo_description = CASE
    WHEN slug = 'n7' AND (seo_description IS NULL OR BINARY seo_description = 'Discover the N7 Collection: expressive fragrances selected for presence, individuality and lasting character.')
      THEN 'Discover the N7 Collection: a signature edit of expressive fragrances selected for presence, individuality, and lasting character.'
    WHEN slug = 'yusuf-bhai-originals' AND (seo_description IS NULL OR BINARY seo_description = 'Distinctive compositions created to move with every mood, moment and personality. From luminous citrus to deep woods and enveloping oud, each fragrance is an…')
      THEN 'Explore 21 original Yusuf Bhai fragrances across the Noble, Teeb and Deja Vu collections, available from N7 Cosmetics in the UK.'
    WHEN slug = 'premium-collection' AND (seo_description IS NULL OR BINARY seo_description = 'A considered edit of distinctive fragrances selected for depth, refinement and lasting presence. From polished woods to luminous signatures, every composition…')
      THEN 'Discover a private edit of distinctive Yusuf Bhai originals and elevated fragrance recreations, selected by N7 Cosmetics for lasting character.'
    WHEN slug = 'recreations' AND (seo_description IS NULL OR BINARY seo_description = 'An expansive fragrance library inspired by celebrated scent profiles. Each composition revisits a familiar mood through the craftsmanship and character of the…')
      THEN 'Discover the Yusuf Bhai recreation collection: independent interpretations of celebrated fragrance profiles for him, her and everyone.'
    ELSE seo_description END,
  updated_at = updated_at
WHERE slug IN ('n7', 'yusuf-bhai-originals', 'premium-collection', 'recreations');

-- Resolve only pre-existing ties, keeping all other positions unchanged.
CREATE TEMPORARY TABLE collection_sort_conflicts AS
SELECT id, last_position + ROW_NUMBER() OVER (ORDER BY sort_order, name, id) AS new_position
FROM (
  SELECT id, name, sort_order, MAX(sort_order) OVER () AS last_position,
    ROW_NUMBER() OVER (PARTITION BY sort_order ORDER BY name, id) AS ordinal
  FROM collections
) ranked WHERE ordinal > 1;
UPDATE collections c JOIN collection_sort_conflicts duplicates ON duplicates.id = c.id
SET c.sort_order = duplicates.new_position, c.updated_at = c.updated_at;
DROP TEMPORARY TABLE collection_sort_conflicts;
COMMIT;

ALTER TABLE collections
  ADD COLUMN storefront_template ENUM('standard','n7','yusuf-bhai-originals','premium-collection','recreations') NOT NULL DEFAULT 'standard',
  ADD UNIQUE KEY uq_collections_sort_order (sort_order);

UPDATE collections SET storefront_template = slug, updated_at = updated_at
WHERE slug IN ('n7','yusuf-bhai-originals','premium-collection','recreations');
