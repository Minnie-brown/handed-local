import type { Seller } from "@/lib/types";

/** Shop photo, or the first letter of the shop name on its color. */
export function ShopAvatar({ s, size }: { s: Pick<Seller, "name" | "color" | "photoUrl">; size?: number }) {
  const style = size ? { width: size, height: size, fontSize: Math.round(size * 0.47) } : undefined;
  return (
    <div className="av" style={{ background: s.color, ...style }}>
      {s.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.photoUrl} alt="" />
      ) : (
        s.name[0]
      )}
    </div>
  );
}
