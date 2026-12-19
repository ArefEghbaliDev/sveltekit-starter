import provincesCities from "./iran-provinces-cities.json";

const CITIES_BY_PROVINCE: Record<string, string[]> = provincesCities;

export function getCities(province: string): string[] {
    return CITIES_BY_PROVINCE[province] ?? [];
}
