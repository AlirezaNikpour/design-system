// Public package barrel exports organized by architectural layer.
// The component generator appends new entries under the matching layer marker.

// --- ui ---
export { Button, type ButtonProps } from './ui/Button/index.js';
export { Card, type CardProps } from './ui/Card/index.js';

// --- blocks ---
export { MediaCard, type MediaCardProps } from './blocks/MediaCard/index.js';

// --- sections ---
export { Hero, type HeroAction, type HeroImage, type HeroProps } from './sections/Hero/index.js';
export { FAQ, type FaqItem, type FAQProps } from './sections/FAQ/index.js';
export { CtaBanner, type CtaAction, type CtaBannerProps } from './sections/CtaBanner/index.js';
