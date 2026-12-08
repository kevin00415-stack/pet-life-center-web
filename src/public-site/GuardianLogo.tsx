import logo from './assets/guardian-product-640.png'
import smallLogo from './assets/guardian-logo-small-256.png'
import './guardian-branding.css'

/** Approved owner image; preserve the whole composition at every size. */
export function GuardianLogo({ eager = false, sizes = '(max-width: 600px) 80vw, 400px' }: { eager?: boolean; sizes?: string }) {
 return <img className="guardian-final-logo" data-guardian-logo="true" src={logo} srcSet={smallLogo + ' 256w, ' + logo + ' 640w'} sizes={sizes} width={640} height={640} alt="Guardian／守望天使" loading={eager ? 'eager' : 'lazy'} decoding="async" />
}
