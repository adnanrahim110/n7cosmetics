import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyStorefrontPageSeo,
  isValidCanonicalUrl,
  normalizeStorefrontPageSeo,
  parseSeoKeywords,
  parseStorefrontPageSeo,
  SEO_CANONICAL_URL_MAX,
  SEO_DESCRIPTION_MAX,
  SEO_KEYWORDS_MAX,
  SEO_TITLE_MAX,
} from "../lib/storefront-pages/seo";

function seoFormData(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

test("normalizeStorefrontPageSeo trims values, enforces bounds, and drops invalid canonical URLs", () => {
  const normalized = normalizeStorefrontPageSeo({
    title: `  ${"a".repeat(SEO_TITLE_MAX + 20)}  `,
    description: `  ${"b".repeat(SEO_DESCRIPTION_MAX + 20)}  `,
    keywords: `  ${"c".repeat(SEO_KEYWORDS_MAX + 20)}  `,
    canonicalUrl: "  https://n7cosmetics.co.uk/recreations  ",
  });

  assert.equal(normalized.title.length, SEO_TITLE_MAX);
  assert.equal(normalized.description.length, SEO_DESCRIPTION_MAX);
  assert.equal(normalized.keywords.length, SEO_KEYWORDS_MAX);
  assert.equal(normalized.canonicalUrl, "https://n7cosmetics.co.uk/recreations");

  assert.deepEqual(normalizeStorefrontPageSeo(null), emptyStorefrontPageSeo());
  assert.equal(
    normalizeStorefrontPageSeo({ canonicalUrl: "javascript:alert(1)" }).canonicalUrl,
    "",
  );
  assert.equal(
    normalizeStorefrontPageSeo({ canonicalUrl: "//evil.com/path" }).canonicalUrl,
    "",
  );
  assert.equal(
    normalizeStorefrontPageSeo({ canonicalUrl: "/yusuf-bhai-originals" }).canonicalUrl,
    "/yusuf-bhai-originals",
  );
});

test("parseStorefrontPageSeo accepts empty fields, valid fields, and rejects invalid lengths or canonical URLs", () => {
  const empty = parseStorefrontPageSeo(seoFormData({}));
  assert.equal(empty.success, true);
  assert.deepEqual(empty.data, emptyStorefrontPageSeo());

  const validRelative = parseStorefrontPageSeo(
    seoFormData({
      seoTitle: "  Originals | N7 Cosmetics  ",
      seoDescription: "  Handcrafted compositions.  ",
      seoKeywords: "  oud, amber, perfume  ",
      seoCanonicalUrl: "  /yusuf-bhai-originals  ",
    }),
  );
  assert.equal(validRelative.success, true);
  assert.deepEqual(validRelative.data, {
    title: "Originals | N7 Cosmetics",
    description: "Handcrafted compositions.",
    keywords: "oud, amber, perfume",
    canonicalUrl: "/yusuf-bhai-originals",
  });

  const validAbsolute = parseStorefrontPageSeo(
    seoFormData({ seoCanonicalUrl: "https://n7cosmetics.co.uk/bundles" }),
  );
  assert.equal(validAbsolute.success, true);

  assert.equal(
    parseStorefrontPageSeo(seoFormData({ seoTitle: "x".repeat(SEO_TITLE_MAX + 1) })).success,
    false,
  );
  assert.equal(
    parseStorefrontPageSeo(seoFormData({ seoDescription: "x".repeat(SEO_DESCRIPTION_MAX + 1) }))
      .success,
    false,
  );
  assert.equal(
    parseStorefrontPageSeo(seoFormData({ seoKeywords: "x".repeat(SEO_KEYWORDS_MAX + 1) })).success,
    false,
  );
  assert.equal(
    parseStorefrontPageSeo(
      seoFormData({ seoCanonicalUrl: `/${"x".repeat(SEO_CANONICAL_URL_MAX)}` }),
    ).success,
    false,
  );
  assert.equal(
    parseStorefrontPageSeo(seoFormData({ seoCanonicalUrl: "javascript:alert(1)" })).success,
    false,
  );
  assert.equal(
    parseStorefrontPageSeo(seoFormData({ seoCanonicalUrl: "//evil.example/page" })).success,
    false,
  );
});

test("parseSeoKeywords splits, trims, filters empty tokens, and deduplicates case-insensitively", () => {
  assert.deepEqual(parseSeoKeywords(undefined), []);
  assert.deepEqual(parseSeoKeywords(" ,  , "), []);
  assert.deepEqual(
    parseSeoKeywords("  Yusuf Bhai, oud perfume , yusuf bhai, Luxury UK, , Oud Perfume "),
    ["Yusuf Bhai", "oud perfume", "Luxury UK"],
  );
  assert.deepEqual(parseSeoKeywords(["  Amber ", "amber", "Musk"]), ["Amber", "Musk"]);
});

test("isValidCanonicalUrl handles edge cases", () => {
  assert.equal(isValidCanonicalUrl(""), true);
  assert.equal(isValidCanonicalUrl("/"), true);
  assert.equal(isValidCanonicalUrl("/sale/buy-5-get-1-free"), true);
  assert.equal(isValidCanonicalUrl("https://n7cosmetics.co.uk/recreations"), true);
  assert.equal(isValidCanonicalUrl("http://localhost:3003/bundles"), true);

  assert.equal(isValidCanonicalUrl("n7cosmetics.co.uk/bundles"), false);
  assert.equal(isValidCanonicalUrl("//n7cosmetics.co.uk/bundles"), false);
  assert.equal(isValidCanonicalUrl("/path with spaces"), false);
  assert.equal(isValidCanonicalUrl("ftp://n7cosmetics.co.uk/file"), false);
  assert.equal(isValidCanonicalUrl("data:text/html,hello"), false);
});
