import { BRAND_LOGO_FILES, BRAND_PRODUCT_NAME } from '../constants/brand.constant';
import type { BrandLogoProps } from '../interfaces/ui.interface';

/**
 * The GrowthPlug Care logo. The brand guide says colour versions go on white or light tints and white versions
 * on navy, gradient or scarlet. "auto" follows the chosen theme, so the dark theme gets the white version.
 */
export function BrandLogo({ variant = 'lockup', tone = 'auto', width, className }: BrandLogoProps) {
  const colourSource = variant === 'lockup' ? BRAND_LOGO_FILES.lockupColour : BRAND_LOGO_FILES.symbolColour;
  const whiteSource = variant === 'lockup' ? BRAND_LOGO_FILES.lockupWhite : BRAND_LOGO_FILES.symbolWhite;
  const size = { width, height: 'auto' } as const;
  const classes = (extra: string) => ['brand-logo', extra, className].filter(Boolean).join(' ');
  const label = BRAND_PRODUCT_NAME;
  return tone === 'white' ? (
    <img src={whiteSource} alt={label} style={size} className={classes('')} />
  ) : tone === 'colour' ? (
    <img src={colourSource} alt={label} style={size} className={classes('')} />
  ) : (
    <>
      <img src={colourSource} alt={label} style={size} className={classes('brand-logo-colour')} />
      <img src={whiteSource} alt="" aria-hidden="true" style={size} className={classes('brand-logo-white')} />
    </>
  );
}
