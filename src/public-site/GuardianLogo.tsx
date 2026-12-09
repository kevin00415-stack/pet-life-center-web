import paw from './assets/guardian-paw.png?no-inline'
import './guardian-branding.css'

export function GuardianLogo({ brand = false }: { brand?: boolean }) {
 return <img className={brand ? 'w2-brand-paw' : 'guardian-final-logo'} data-guardian-logo={brand ? undefined : true}
  src={paw} width={138} height={110} alt={brand ? '' : 'Guardian／守望天使'} decoding="async"/>
}
