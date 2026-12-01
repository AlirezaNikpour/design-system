import m from './AtlasMobile.module.css';

/** Ambient aurora behind the mobile experience (decorative). */
export default function MobileAtmosphere() {
  return (
    <div className={m.atmosphere} aria-hidden="true">
      <span className={m.orbMint} />
      <span className={m.orbViolet} />
      <span className={m.vignette} />
    </div>
  );
}