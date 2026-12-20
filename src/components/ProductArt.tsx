// Placeholder illustrations for items without photos (ported from the prototype).

const ART: Record<string, (c: string) => string> = {
  gift: (c) => `<rect x="22" y="40" width="56" height="40" rx="4" fill="${c}"/><rect x="18" y="32" width="64" height="12" rx="3" fill="${c}" opacity=".8"/><rect x="46" y="32" width="8" height="48" fill="#fff" opacity=".85"/><path d="M50 32c-8-14-22-8-12 0M50 32c8-14 22-8 12 0" stroke="${c}" stroke-width="4" fill="none"/>`,
  sweater: (c) => `<path d="M34 22l-18 10 6 18 10-4v36h36V46l10 4 6-18-18-10c-3 7-9 10-16 10s-13-3-16-10z" fill="${c}"/><path d="M40 52h20M42 60h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  earrings: (c) => `<circle cx="34" cy="56" r="16" fill="none" stroke="${c}" stroke-width="7"/><circle cx="66" cy="56" r="16" fill="none" stroke="${c}" stroke-width="7"/><circle cx="34" cy="34" r="4" fill="${c}"/><circle cx="66" cy="34" r="4" fill="${c}"/>`,
  dish: (c) => `<ellipse cx="50" cy="58" rx="34" ry="16" fill="${c}"/><ellipse cx="50" cy="54" rx="26" ry="10" fill="#fff" opacity=".55"/><circle cx="42" cy="53" r="3" fill="#ffb400"/><circle cx="56" cy="55" r="2.5" fill="#e5337a"/>`,
  tote: (c) => `<path d="M36 38c0-14 28-14 28 0" stroke="${c}" stroke-width="4" fill="none"/><rect x="24" y="38" width="52" height="44" rx="4" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="42" cy="58" r="7" fill="#ffb400"/><circle cx="58" cy="64" r="6" fill="#e5337a"/><path d="M38 72l10-4" stroke="#1f8a5b" stroke-width="3"/>`,
  sticker: (c) => `<rect x="24" y="24" width="38" height="38" rx="8" fill="${c}" transform="rotate(-8 43 43)"/><circle cx="62" cy="60" r="18" fill="#ffb400"/><path d="M54 60l6 6 10-12" stroke="#fff" stroke-width="4" fill="none"/>`,
  candle: (c) => `<rect x="32" y="40" width="36" height="42" rx="6" fill="${c}"/><rect x="32" y="52" width="36" height="12" fill="#fff" opacity=".7"/><path d="M50 40v-6" stroke="#333" stroke-width="2"/><path d="M50 20c6 6 4 12 0 13-4-1-6-7 0-13z" fill="#ffb400"/>`,
  soap: (c) => `<rect x="20" y="38" width="60" height="34" rx="10" fill="${c}"/><circle cx="34" cy="32" r="6" fill="#fff" stroke="${c}" stroke-width="2"/><circle cx="46" cy="24" r="4" fill="#fff" stroke="${c}" stroke-width="2"/><path d="M32 54h36" stroke="#fff" stroke-width="3" opacity=".7"/>`,
  mug: (c) => `<rect x="26" y="34" width="38" height="44" rx="6" fill="${c}"/><path d="M64 44h6a8 8 0 010 16h-6" stroke="${c}" stroke-width="6" fill="none"/><path d="M26 46h38" stroke="#fff" stroke-width="3" opacity=".6"/>`,
  bowl: (c) => `<path d="M16 46h68c0 20-14 32-34 32S16 66 16 46z" fill="${c}"/><path d="M24 40h52c0 4-12 6-26 6s-26-2-26-6z" fill="${c}" opacity=".6"/><path d="M30 56c6 4 34 4 40 0" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/>`,
  vase: (c) => `<path d="M42 20h16v10c10 8 12 22 8 38-2 8-6 12-16 12s-14-4-16-12c-4-16-2-30 8-38z" fill="${c}"/><path d="M50 20c-4-10 4-12 6-6" stroke="#1f8a5b" stroke-width="3" fill="none"/>`,
  board: (c) => `<rect x="18" y="30" width="56" height="44" rx="10" fill="${c}"/><circle cx="80" cy="52" r="6" fill="none" stroke="${c}" stroke-width="4"/><path d="M26 42h40M26 52h40M26 62h40" stroke="#fff" stroke-width="1.5" opacity=".35"/>`,
  car: (c) => `<path d="M20 60h60v10H20zM30 60l8-16h24l8 16" fill="${c}"/><circle cx="34" cy="72" r="7" fill="#3b2a1a"/><circle cx="66" cy="72" r="7" fill="#3b2a1a"/>`,
  box: (c) => `<rect x="20" y="42" width="60" height="36" rx="4" fill="${c}"/><rect x="16" y="32" width="68" height="14" rx="4" fill="${c}" opacity=".8"/><circle cx="50" cy="56" r="4" fill="#ffb400"/>`,
  beanie: (c) => `<path d="M22 66c0-22 12-34 28-34s28 12 28 34z" fill="${c}"/><rect x="18" y="62" width="64" height="14" rx="6" fill="${c}" opacity=".75"/><circle cx="50" cy="26" r="10" fill="#fff" stroke="${c}" stroke-width="3"/>`,
  quilt: (c) => `<g fill="${c}"><rect x="20" y="20" width="20" height="20"/><rect x="60" y="20" width="20" height="20"/><rect x="40" y="40" width="20" height="20"/><rect x="20" y="60" width="20" height="20"/><rect x="60" y="60" width="20" height="20"/></g><g fill="#ffb400" opacity=".8"><rect x="40" y="20" width="20" height="20"/><rect x="20" y="40" width="20" height="20"/><rect x="60" y="40" width="20" height="20"/><rect x="40" y="60" width="20" height="20"/></g>`,
  scarf: (c) => `<path d="M30 20h40v20c-6 4-14 6-20 6s-14-2-20-6z" fill="${c}"/><path d="M52 44l8 36h-14l-4-34z" fill="${c}" opacity=".8"/><path d="M46 80v6M50 80v6M54 80v6" stroke="${c}" stroke-width="2"/>`,
  balm: (c) => `<rect x="22" y="44" width="14" height="34" rx="4" fill="${c}"/><rect x="43" y="38" width="14" height="40" rx="4" fill="${c}" opacity=".8"/><rect x="64" y="44" width="14" height="34" rx="4" fill="${c}" opacity=".6"/>`,
  poster: (c) => `<rect x="24" y="16" width="52" height="68" rx="3" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="60" cy="36" r="8" fill="#ffb400"/><path d="M28 70c8-10 14-10 22 0s14 10 22 0v10H28z" fill="${c}"/><path d="M30 60l12-14 10 10 8-6" stroke="${c}" stroke-width="3" fill="none"/>`,
  towel: (c) => `<rect x="26" y="18" width="48" height="64" rx="4" fill="#fff" stroke="${c}" stroke-width="3"/><path d="M26 30h48M26 70h48" stroke="${c}" stroke-width="5"/><path d="M40 50h20" stroke="${c}" stroke-width="3"/>`,
  mobile: (c) => `<path d="M50 14v14M22 30h56" stroke="${c}" stroke-width="3"/><path d="M28 30v20M50 30v30M72 30v16" stroke="${c}" stroke-width="2"/><circle cx="28" cy="56" r="8" fill="${c}"/><path d="M50 62l8 14H42z" fill="#ffb400"/><circle cx="72" cy="52" r="7" fill="${c}" opacity=".7"/>`,
  pendant: (c) => `<path d="M22 22c10 22 46 22 56 0" stroke="#888" stroke-width="2" fill="none"/><path d="M50 40l16 18-16 20-16-20z" fill="${c}" opacity=".85"/>`,
  sun: (c) => `<circle cx="50" cy="54" r="26" fill="${c}" opacity=".35"/><path d="M28 58c8-8 14-8 22 0s14 8 22 0" stroke="${c}" stroke-width="5" fill="none"/><path d="M50 14v14" stroke="#888" stroke-width="2"/>`,
  wallet: (c) => `<rect x="20" y="32" width="60" height="40" rx="6" fill="${c}"/><path d="M20 44h60" stroke="#fff" stroke-width="2" stroke-dasharray="3 3" opacity=".7"/><rect x="58" y="50" width="22" height="12" rx="3" fill="${c}" stroke="#fff" stroke-width="2"/>`,
  fob: (c) => `<circle cx="50" cy="30" r="10" fill="none" stroke="#888" stroke-width="4"/><rect x="40" y="40" width="20" height="40" rx="8" fill="${c}"/>`,
  honey: (c) => `<rect x="30" y="32" width="40" height="48" rx="8" fill="${c}"/><rect x="28" y="22" width="44" height="12" rx="3" fill="#7c5a10"/><path d="M42 50l8-5 8 5v10l-8 5-8-5z" fill="#fff" opacity=".7"/>`,
  beads: (c) => `${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283;return `<circle cx="${50+26*Math.cos(a)}" cy="${52+26*Math.sin(a)}" r="6" fill="${i%3?c:'#ffb400'}"/>`}).join('')}`};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ProductArt({ kind, color, bg, imageUrl, alt }: { kind: string; color: string; bg: string; imageUrl?: string | null; alt?: string }) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={alt ?? ""} className="art" />;
  }
  const c = HEX.test(color) ? color : "#e5337a";
  const b = HEX.test(bg) ? bg : "#ffe1ec";
  const draw = Object.hasOwn(ART, kind) ? ART[kind] : ART.gift;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="art" dangerouslySetInnerHTML={{ __html: `<rect width="100" height="100" fill="${b}"/>${draw(c)}` }} />
  );
}
