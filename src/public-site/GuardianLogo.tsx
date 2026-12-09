import paw from './assets/guardian-paw.svg?no-inline'
import './guardian-branding.css'

export function GuardianLogo({ brand = false }: { brand?: boolean }) {
 return <img className={brand ? 'w2-brand-paw' : 'guardian-final-logo'} data-guardian-logo={brand ? undefined : true}
  src={paw} width={128} height={104} alt={brand ? '' : 'Guardian／守望天使'} decoding="async"/>
}
