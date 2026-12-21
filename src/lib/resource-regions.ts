import subdivisions from "./country-subdivisions.json";

// ISO 3166-2 via Debian iso-codes / pycountry. HK districts: Hong Kong
// Home Affairs Department, https://www.had.gov.hk/en/18_districts/my_map.htm
const options: Record<string, string[][]> = subdivisions;

export function countryRegions(country: string): { code: string; name: string }[] {
  return (options[country] ?? []).map(([code, name]) => ({ code, name }));
}

export function validResourceRegion(country: string, region?: string): string {
  return countryRegions(country).some((item) => item.code === region) ? region! : "";
}

export function filterRegionalResources<T extends { regions?: string[] }>(items: T[], region: string): T[] {
  const matching = new Set<string>();
  const rows = options[region.split("-")[0]] ?? [];
  let current = region;
  while (current && !matching.has(current)) {
    matching.add(current);
    current = rows.find(([code]) => code === current)?.[2] ?? "";
  }
  return items.filter((item) => !region || !item.regions?.length || item.regions.some((code) => matching.has(code)));
}