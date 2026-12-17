import officialAreas from './taiwan-administrative-areas.json'

// NLSC 2026-12-13 verified snapshot, including official string codes and source attribution.
export const taiwanDistricts: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
 officialAreas.counties.map(county => [county.countyname, county.districts.map(town => town.townname)]),
)

/** The district survives only while the city is unchanged. Used by the city dropdown AND the GPS-suggested city buttons. */
export const districtAfterCityChange = (previousCity: string, nextCity: string, district: string) => (previousCity === nextCity ? district : '')
