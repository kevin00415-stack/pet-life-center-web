import { countryConfigs } from './location-contract'
import { regions } from './search-contract'
import type { AdAudience } from './homepage-ads'

export function AdRegionFields({ value, onChange, english = false }: { value: AdAudience; onChange: (value: AdAudience) => void; english?: boolean }) {
  const locale = english ? 'en-US' : 'zh-TW'
  return <div className="ad-region-fields">
    <label>{english ? 'Ad country' : '廣告國家'}<select aria-label={english ? 'Ad country' : '廣告國家'} value={value.country} onChange={event => onChange({ country: event.target.value, city: '' })}>
      <option value="">{english ? 'All countries' : '不限國家'}</option>
      {countryConfigs.map(country => <option value={country.code} key={country.code}>{country.name[locale]}</option>)}
    </select></label>
    <label>{english ? 'Ad city' : '廣告城市'}{value.country === 'TW'
      ? <select aria-label={english ? 'Ad city' : '廣告城市'} value={value.city} onChange={event => onChange({ ...value, city: event.target.value })}><option value="">{english ? 'All cities' : '不限縣市'}</option>{regions.map(city => <option key={city.id} value={city.id}>{city.name[locale]}</option>)}</select>
      : <input aria-label={english ? 'Ad city' : '廣告城市'} disabled={!value.country} value={value.city} maxLength={100} placeholder={english ? 'All cities when blank' : '留空表示不限城市'} onChange={event => onChange({ ...value, city: event.target.value })}/>}
    </label>
  </div>
}
