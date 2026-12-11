import { useId } from "react";
import { cn } from "@/lib/utils";

/*
 * The JAKAH logo: a stitched leather pocket holding something valuable, and the lowercase
 * wordmark "jakah" (Urbanist ExtraBold, converted to outlines). Geometry matches the logo pack.
 * The stitches and the dot are cut out of the pocket, so the background shows through.
 */
const POCKET = "M20 28 H100 V68 C100 90 82 106 60 106 C38 106 20 90 20 68 Z";
const STITCH = "M29 36 V68 C29 85 43 97 60 97 C77 97 91 85 91 68 V36";
const WORDMARK = "M-80 500V224Q-29 224 13.0 199.5Q55 175 80.0 133.0Q105 91 105 40V-1000H381V40Q381 167 319.5 271.0Q258 375 153.5 437.5Q49 500 -80 500ZM245 -1115Q185 -1115 144.0 -1155.0Q103 -1195 103 -1254Q103 -1313 144.0 -1353.0Q185 -1393 244 -1393Q303 -1393 343.5 -1353.0Q384 -1313 384 -1254Q384 -1195 344.5 -1155.0Q305 -1115 245 -1115Z M1315.0 -1000H1591.0V0H1314.0L1301.0 -104Q1262.0 -46 1201.0 -10.0Q1140.0 26 1058.0 26Q946.0 26 849.0 -16.0Q752.0 -58 678.0 -132.0Q604.0 -206 562.5 -303.5Q521.0 -401 521.0 -513Q521.0 -620 560.0 -713.0Q599.0 -806 670.0 -877.0Q741.0 -948 833.5 -988.0Q926.0 -1028 1033.0 -1028Q1125.0 -1028 1198.5 -989.0Q1272.0 -950 1327.0 -890ZM1051.0 -239Q1119.0 -239 1174.0 -274.0Q1229.0 -309 1261.0 -368.5Q1293.0 -428 1293.0 -500Q1293.0 -573 1261.0 -632.0Q1229.0 -691 1174.0 -726.0Q1119.0 -761 1051.0 -761Q982.0 -761 926.0 -726.0Q870.0 -691 837.0 -631.5Q804.0 -572 804.0 -500Q804.0 -428 837.5 -368.5Q871.0 -309 927.0 -274.0Q983.0 -239 1051.0 -239Z M2679.0 0H2361.0L2149.0 -365L2027.0 -220V0H1751.0V-1500H2027.0V-649L2321.0 -1000H2681.0L2338.0 -589Z M3543.0 -1000H3819.0V0H3542.0L3529.0 -104Q3490.0 -46 3429.0 -10.0Q3368.0 26 3286.0 26Q3174.0 26 3077.0 -16.0Q2980.0 -58 2906.0 -132.0Q2832.0 -206 2790.5 -303.5Q2749.0 -401 2749.0 -513Q2749.0 -620 2788.0 -713.0Q2827.0 -806 2898.0 -877.0Q2969.0 -948 3061.5 -988.0Q3154.0 -1028 3261.0 -1028Q3353.0 -1028 3426.5 -989.0Q3500.0 -950 3555.0 -890ZM3279.0 -239Q3347.0 -239 3402.0 -274.0Q3457.0 -309 3489.0 -368.5Q3521.0 -428 3521.0 -500Q3521.0 -573 3489.0 -632.0Q3457.0 -691 3402.0 -726.0Q3347.0 -761 3279.0 -761Q3210.0 -761 3154.0 -726.0Q3098.0 -691 3065.0 -631.5Q3032.0 -572 3032.0 -500Q3032.0 -428 3065.5 -368.5Q3099.0 -309 3155.0 -274.0Q3211.0 -239 3279.0 -239Z M4908.0 -636V0H4632.0V-560Q4632.0 -613 4606.5 -655.5Q4581.0 -698 4538.5 -723.0Q4496.0 -748 4444.0 -748Q4392.0 -748 4349.0 -723.0Q4306.0 -698 4281.0 -655.5Q4256.0 -613 4256.0 -560V0H3980.0L3979.0 -1500H4255.0L4256.0 -926Q4306.0 -974 4373.5 -1001.0Q4441.0 -1028 4516.0 -1028Q4625.0 -1028 4713.5 -975.0Q4802.0 -922 4855.0 -833.5Q4908.0 -745 4908.0 -636Z";

function Pocket({ colour, maskId, stitched }: { colour: string; maskId: string; stitched: boolean }) {
  if (!stitched) {
    return <path d={`${POCKET} M47 62 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z`} fill={colour} fillRule="evenodd" />;
  }
  return (
    <>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="#fff" />
          <path d={STITCH} fill="none" stroke="#000" strokeWidth="3.2" strokeLinecap="round" pathLength={100} strokeDasharray="2.6 3.893" />
          <circle cx="60" cy="62" r="13" fill="#000" />
        </mask>
      </defs>
      <path d={POCKET} fill={colour} mask={`url(#${maskId})`} />
    </>
  );
}

/** The pocket alone. Below 32px it drops the stitches. */
export function LogoSymbol({
  className,
  tone = "colour",
  title,
  small = false,
}: {
  className?: string;
  tone?: "colour" | "reversed";
  title?: string;
  small?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const colour = tone === "reversed" ? "var(--color-sand)" : "var(--color-sokoto)";
  return (
    <svg
      viewBox="16 24 88 86"
      className={cn("h-8 w-auto", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <Pocket colour={colour} maskId={`pocket-${id}`} stitched={!small} />
    </svg>
  );
}

/** Symbol + wordmark, optically aligned. The wordmark stays in Latin letters in every language. */
export function Logo({ className, tone = "colour" }: { className?: string; tone?: "colour" | "reversed" }) {
  const id = useId().replace(/:/g, "");
  const pocket = tone === "reversed" ? "var(--color-sand)" : "var(--color-sokoto)";
  const word = tone === "reversed" ? "var(--color-sand)" : "var(--color-cocoa)";
  return (
    <svg viewBox="-40 -1540 7237 2080" className={cn("h-8 w-auto", className)} role="img" aria-label="JAKAH">
      <g transform="translate(-392.3 -1814.2) scale(19.6154)">
        <Pocket colour={pocket} maskId={`logo-${id}`} stitched />
      </g>
      <path transform="translate(2169.2 0)" d={WORDMARK} fill={word} />
    </svg>
  );
}
