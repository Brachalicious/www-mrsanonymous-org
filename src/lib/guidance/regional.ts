import { countryRegions, validResourceRegion } from "../resource-regions";
import { answerGuidanceForCountry, matchGuidanceTopic, isImmediateDanger, normalizeGuidanceText, GUIDANCE_TOPICS } from "./knowledge";

const RESOURCE_TOPICS = new Set([
  "resources", "shelter_housing", "financial_help", "legal_help",
  "community_faith_support", "refer_resources", "sexual_assault",
  "child_abuse", "teen_dating", "lgbtq_support", "suicidal",
]);

export function answerGuidanceForRegion(text: string, country?: string | null, selectedRegion?: string): string {
  const code = country?.trim().toUpperCase() ?? "";
  const region = validResourceRegion(code, selectedRegion);
  const base = answerGuidanceForCountry(text, code);
  const topic = matchGuidanceTopic(text);
  // Never attach the selected area to an explicitly requested other country,
  // navigation answers or immediate-danger instructions.
  if (!region || !topic || (!RESOURCE_TOPICS.has(topic.id) && !topic.id.startsWith("country_support_"))) return base;
  if (topic.id.startsWith("country_support_") && topic.id !== `country_support_${code.toLowerCase()}`) return base;
  if (isImmediateDanger(normalizeGuidanceText(text))) return base;
  const name = countryRegions(code).find((r) => r.code === region)?.name;
  const intro = `For your selected area, ${name}: open Resources to see this region’s listings alongside country-level services. Local coverage, eligibility and availability must be confirmed with the organization.`;

  if (code === "US" && ["resources", "shelter_housing", "financial_help", "legal_help", "community_faith_support", "refer_resources"].includes(topic.id)) {
    const local: string[] = [];
    if (region === "US-NY") {
      if (topic.id === "financial_help" || topic.id === "resources") local.push("[NY OPDV — SAFE funding program](https://opdv.ny.gov/survivors-access-financial-empowerment-safe): survivor financial empowerment funding. Check eligibility and current availability; funding is not guaranteed.");
      if (topic.id === "legal_help" || topic.id === "community_faith_support" || topic.id === "resources") local.push("[Sanctuary for Families](https://sanctuaryforfamilies.org/): services for survivors of domestic and gender-based violence in New York.");
      local.push("[NYSCADV program directory](https://www.nyscadv.org/find-help/program-directory.html): find domestic violence programs near you in New York.");
    }
    local.push(`[Domestic violence programs in ${name}](https://www.domesticshelters.org/help/${region.slice(3).toLowerCase()}): use the directory to find nearby programs and ask about shelter, legal referrals or financial support.`);
    return `${intro}\n\n${local.map((item) => `- ${item}`).join("\n")}\n\nFor US domestic violence support, call 1-800-799-7233. You can save useful contacts to My Phonebook from Resources. I cannot confirm vacancies, grant awards or individual eligibility.`;
  }
  if (code !== "US" && code !== "IL" && /Rachel's Place|New York|Minnesota|US services|National Domestic Violence Hotline|Trevor Project|988 Suicide/i.test(base)) {
    const countryAnswer = GUIDANCE_TOPICS.find((item) => item.id === `country_support_${code.toLowerCase()}`)?.answer;
    return `${intro}\n\n${countryAnswer ?? "Open Resources with your country selected for local hotlines and support. [NO MORE Global Directory](https://nomoredirectory.org/) can help you find services by country and region. Ask the organization about support in your area; I cannot confirm local availability."}\n\nYou can save useful contacts to My Phonebook from Resources.`;
  }
  return `${intro}\n\n${base}`;
}