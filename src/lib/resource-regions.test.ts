import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { countryRegions, validResourceRegion, filterRegionalResources } from "./resource-regions";

test("every country offered in Resources has state, province or district options", () => {
  const source = readFileSync(new URL("../routes/resources.tsx", import.meta.url), "utf8");
  const countries = ["US", ...Array.from(source.matchAll(/code: "([A-Z]{2})"/g), (m) => m[1])];
  for (const country of countries) {
    const regions = countryRegions(country);
    assert.ok(regions.length > 0, country);
    assert.equal(new Set(regions.map((r) => r.code)).size, regions.length, country);
  }
  assert.ok(countryRegions("US").some((r) => r.name === "New York"));
  assert.ok(countryRegions("CA").some((r) => r.name === "Ontario"));
  assert.ok(countryRegions("AU").some((r) => r.name === "Queensland"));
  assert.equal(countryRegions("HK").length, 18);
});

test("a region from another country or an invalid URL never filters the new country", () => {
  assert.equal(validResourceRegion("US", "US-NY"), "US-NY");
  assert.equal(validResourceRegion("IL", "US-NY"), "");
  assert.equal(validResourceRegion("CA", "made-up"), "");
});

test("regional filtering retains country-level listings and excludes other regions", () => {
  const items = [{ name: "National" }, { name: "Ontario", regions: ["CA-ON"] }, { name: "Quebec", regions: ["CA-QC"] }];
  assert.deepEqual(filterRegionalResources(items, "CA-ON").map((r) => r.name), ["National", "Ontario"]);
  assert.equal(filterRegionalResources(items, "").length, 3);
  const englishDistrict = countryRegions("GB").find((r) => r.name === "Westminster");
  assert.ok(englishDistrict);
  assert.equal(filterRegionalResources([{ regions: ["GB-ENG"] }], englishDistrict.code).length, 1);
});