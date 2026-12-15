import type { CSSProperties } from "react";

/** Tiny retro sprites drawn from character grids (no raster assets, crisp at any size). */
const PALETTE: Record<string, string> = {
  K: "#101828", W: "#FFFFFF", C: "#EFE6D2", G: "#128E44", g: "#0B6B32", P: "#7355A3", p: "#A98BD6",
  Y: "#E2B43B", O: "#FF5E24", B: "#2F6FDB", b: "#1B3F86", S: "#C9D1DC", s: "#8A94A6", N: "#8A5A2B", R: "#D63B3B", L: "#9FD4F6",
};

export const SPRITES = {
  cauliflower: [
    "...KKKKKK...",
    "..KWWCWWWK..",
    ".KWCWWWCWWK.",
    ".KWWWCWWWWK.",
    ".KCWWWWCWWK.",
    ".KWWCWWWWCK.",
    "..KWWWCWWK..",
    "..KGGKKGGK..",
    ".KGgGGGGgGK.",
    ".KGGgGGgGGK.",
    "..KKGGGGKK..",
    "....KKKK....",
  ],
  cabbage: [
    "...KKKKKK...",
    "..KPPPPPPK..",
    ".KPpPPPPpPK.",
    ".KPPpppPPPK.",
    "KPpPPPPpPpPK",
    "KPPpPppPPPPK",
    "KPpPPpPPpPPK",
    "KPPpPPPPPpPK",
    ".KPPpPPpPPK.",
    ".KPPPPPPPPK.",
    "..KPPPPPPK..",
    "...KKKKKK...",
  ],
  turmeric: [
    "............",
    "......KKK...",
    ".....KYYOK..",
    "....KYYOOK..",
    "...KYYOOK...",
    "..KYYOOK....",
    ".KYYOOK.....",
    ".KYOOK......",
    "KYYOK.......",
    "KOOK........",
    ".KK.........",
    "............",
  ],
  flask: [
    "....KKKK....",
    ".....KWK....",
    ".....KWK....",
    "....KWWWK...",
    "...KWWWWWK..",
    "..KWWWWWWWK.",
    ".KLLLLLLLLLK",
    ".KLLLLLLLLLK",
    "KLLLLLLLLLLK",
    "KLLLLLLLLLLK",
    ".KKKKKKKKKK.",
  ],
  arduino: [
    "KKKKKKKKKKKKKK",
    "KBBBBBBBBBBBBK",
    "KBSSBBKKKKKKBK",
    "KBSSBBKKKKKKBK",
    "KBBBBBKKKKKKBK",
    "KBRBBBBBBBBBBK",
    "KBBBBBBBBBBBBK",
    "KKKKKKKKKKKKKK",
  ],
  dht11: [
    "..KKKKKKKK..",
    ".KBBBBBBBBK.",
    ".KBbBbBbBbK.",
    ".KBBBBBBBBK.",
    ".KBbBbBbBbK.",
    ".KBBBBBBBBK.",
    ".KBbBbBbBbK.",
    ".KBBBBBBBBK.",
    "..KKKKKKKK..",
    "...K.K.K.K..",
    "...K.K.K.K..",
  ],
  mq135: [
    "...KKKKKK...",
    "..KSsSsSsK..",
    ".KsSsSsSsSK.",
    ".KSsSsSsSsK.",
    ".KsSsSsSsSK.",
    ".KSsSsSsSsK.",
    "..KsSsSsSK..",
    "KKKKKKKKKKKK",
    "KGGGGGGGGGGK",
    "KGGGGGGGGGGK",
    "KKKKKKKKKKKK",
  ],
  loadcell: [
    "KKKKKKKKKKKKKK",
    "KSSSSSSSSSSSSK",
    "KSSKKSSSSKKSSK",
    "KSKSSKSSKSSKSK",
    "KSSKKSSSSKKSSK",
    "KSSSSSSSSSSSSK",
    "KKKKKKKKKKKKKK",
  ],
  leaf: [
    "......KK....",
    "....KKGGK...",
    "..KKGGGGGK..",
    ".KGGGgGGGGK.",
    ".KGGgGGGGK..",
    ".KGgGGGGK...",
    "..KGGGKK....",
    "...KKK......",
  ],
  spark: [
    "....K....",
    "....Y....",
    "...KYK...",
    "KYYYWYYYK",
    "...KYK...",
    "....Y....",
    "....K....",
  ],
  box: [
    "KKKKKKKKKKKK",
    "KNNNNNNNNNNK",
    "KNNKKKKKKNNK",
    "KNNKLLLLKNNK",
    "KNNKLLLLKNNK",
    "KNNKKKKKKNNK",
    "KNNNNNNNNNNK",
    "KKKKKKKKKKKK",
  ],
  chip: [
    "..K..K..K..K..",
    "KKKKKKKKKKKKKK",
    "KGGGGGGGGGGGGK",
    "KGKKKKKKKKKKGK",
    "KGKGGGGGGGGKGK",
    "KGKKKKKKKKKKGK",
    "KGGGGGGGGGGGGK",
    "KKKKKKKKKKKKKK",
    "..K..K..K..K..",
  ],
} as const;

export type SpriteName = keyof typeof SPRITES;

export default function Sprite({
  name,
  size = 5,
  className,
  recolor,
  title,
  style,
}: {
  name: SpriteName;
  /** pixel size in CSS px */
  size?: number;
  className?: string;
  recolor?: Record<string, string>;
  title?: string;
  style?: CSSProperties;
}) {
  const rows = SPRITES[name] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === ".") continue;
      const fill = recolor?.[ch] ?? PALETTE[ch];
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={fill} />);
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w * size}
      height={h * size}
      shapeRendering="crispEdges"
      className={className}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
}
