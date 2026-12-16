-- Preserve every distinct position and the first category in each legacy tie.
-- Only tied siblings after the first are appended, in their previous display order.
CREATE TEMPORARY TABLE category_sort_conflicts AS
SELECT id, last_position + ROW_NUMBER() OVER (PARTITION BY collection_id ORDER BY sort_order, name, id) AS new_position
FROM (
  SELECT id, collection_id, name, sort_order,
    MAX(sort_order) OVER (PARTITION BY collection_id) AS last_position,
    ROW_NUMBER() OVER (PARTITION BY collection_id, sort_order ORDER BY name, id) AS ordinal
  FROM categories
) ranked WHERE ordinal > 1;

UPDATE categories c JOIN category_sort_conflicts duplicates ON duplicates.id = c.id
SET c.sort_order = duplicates.new_position, c.updated_at = c.updated_at;
DROP TEMPORARY TABLE category_sort_conflicts;

ALTER TABLE categories ADD UNIQUE KEY uq_categories_collection_sort_order (collection_id, sort_order);
