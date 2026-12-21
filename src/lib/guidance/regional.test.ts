import { test } from "node:test";
import { strict as assert } from "node:assert";
import { answerGuidanceForRegion } from "./regional";
import { answerGuidanceForCountry } from "./knowledge";

test("new regional funding answers use New York sources without offering other states", () => {
  const answer = answerGuidanceForRegion("i need money", "US", "US-NY");
  assert.match(answer, /New York/);
  assert.match(answer, /SAFE funding program/);
  assert.doesNotMatch(answer, /Minnesota|California|Amanah/);
  assert.match(answerGuidanceForRegion("i need a shelter", "US", "US-CA"), /domesticshelters.org\/help\/ca/);
});
test("every valid selected region informs new resource questions", () => {
  for (const [country, region, name] of [["CA", "CA-ON", "Ontario"], ["AU", "AU-QLD", "Queensland"], ["IL", "IL-TA", "Tall Abīb"]]) {
    const answer = answerGuidanceForRegion("i need a shelter", country, region);
    assert.ok(answer.includes(name));
    assert.doesNotMatch(answer, /Rachel's Place|Minnesota|US services/);
  }
});
test("invalid regions, navigation and explicit other countries retain their answers", () => {
  for (const [question, country, region] of [["where are my saved notes", "US", "US-NY"], ["i need money", "IL", "US-NY"], ["domestic violence help in Canada", "IL", "IL-TA"], ["hes coming and im trapped", "US", "US-NY"]]) {
    assert.equal(answerGuidanceForRegion(question, country, region), answerGuidanceForCountry(question, country));
  }
});
test("changing selection only affects answers generated afterwards", () => {
  const saved = answerGuidanceForRegion("i need money", "US", "US-NY");
  const next = answerGuidanceForRegion("i need money", "US", "US-CA");
  assert.match(saved, /SAFE funding program/);
  assert.doesNotMatch(next, /SAFE funding program/);
  assert.match(next, /California/);
});