import { useState, useEffect } from 'react';
import {
  Backpack,
  ShirtFolded as Shirt,
  Footprints,
  Sunglasses as Glasses,
  Beanie as HatGlasses,
  Headphones,
  BatteryCharging,
  Pill,
  Drop as SprayCan,
  Drop as Droplet,
  Cookie,
  Sparkle as Sparkles,
  FileText,
  IdentificationCard as IdCard,
  Hand,
  ShieldCheck,
  Stamp,
  Airplane as Plane,
  CreditCard,
} from '@phosphor-icons/react';
import type { TripHighlightIconType } from '../../constants/tripHighlightIcons';
import WaterBottleIcon from '../../components/icons/WaterBottleIcon';
import UniversalAdapterIcon from '../../components/icons/UniversalAdapterIcon';
import PassportIcon from '../../components/icons/PassportIcon';
import PassportPhotoIcon from '../../components/icons/PassportPhotoIcon';
import DocumentCopiesIcon from '../../components/icons/DocumentCopiesIcon';
import { matchThingsToCarryIconKey, type ThingsToCarryIconKey } from '../../constants/thingsToCarryIconRules';

// Tracks whether the viewport is at/above the `sm` breakpoint (640px) so
// scroll-triggered entrance animations can be skipped on mobile (per design
// request) while remaining on larger screens.
export function useIsDesktop(): boolean {
  const getValue = () => (typeof window === 'undefined' ? true : window.innerWidth >= 640);
  const [isDesktop, setIsDesktop] = useState(getValue);

  useEffect(() => {
    const onResize = () => setIsDesktop(getValue());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return isDesktop;
}

// Fallback icon matching for Things to Carry items that don't have an
// admin-picked icon. The keyword→key matching rules are shared with the PDF
// export (see constants/thingsToCarryIconRules.ts) so both resolve to the
// same *kind* of glyph — both the live site and the PDF export render via
// @phosphor-icons/react now.
const THINGS_TO_CARRY_ICONS: Record<ThingsToCarryIconKey | 'default', TripHighlightIconType> = {
  jacket: Shirt,
  shoe: Footprints,
  sunglasses: Glasses,
  cap: HatGlasses,
  glove: Hand,
  earphone: Headphones,
  adapter: UniversalAdapterIcon as unknown as TripHighlightIconType,
  powerBank: BatteryCharging,
  medicine: Pill,
  sunscreen: SprayCan,
  moisturizer: Droplet,
  waterBottle: WaterBottleIcon as unknown as TripHighlightIconType,
  snack: Cookie,
  wipe: Sparkles,
  tissue: FileText,
  photo: PassportPhotoIcon as unknown as TripHighlightIconType,
  visa: Stamp,
  flight: Plane,
  insurance: ShieldCheck,
  card: CreditCard,
  passport: PassportIcon as unknown as TripHighlightIconType,
  documentCopies: DocumentCopiesIcon as unknown as TripHighlightIconType,
  idProof: IdCard,
  default: Backpack,
};

export function getThingsToCarryIcon(item: string): TripHighlightIconType {
  return THINGS_TO_CARRY_ICONS[matchThingsToCarryIconKey(item)];
}
