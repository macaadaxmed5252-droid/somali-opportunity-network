import { BadgeCheck, CircleCheck } from "lucide-react";
import { CATEGORY_ICONS } from "../opportunity/categoryIcons.js";
import { usePointerTilt } from "../../hooks/usePointerTilt.js";
import { ArchitectureScene, AssistantScene, CoverageScene } from "./ProductScenes.jsx";

/*
 * Illustrations for the page headers, drawn in SVG with the brand tokens only (fills and
 * strokes are token utilities, gradient stops are .stop-* classes in styles/showcase.css).
 * No image files: nothing extra to download on a slow connection, sharp at every size.
 * Decorative: the wrapper is aria-hidden, every idea shown is also said in the page's words.
 */

const W = 480;
const H = 380;

// Glow, orbit rings and a dot grid shared by every drawing. `id` keeps gradient ids unique.
function Backdrop({ id }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0%" className="stop-amber" stopOpacity="0.35" />
          <stop offset="100%" className="stop-clear" />
        </radialGradient>
        <pattern id={`${id}-dots`} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" className="fill-ink-muted" opacity="0.28" />
        </pattern>
        <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" className="stop-pine" />
          <stop offset="100%" className="stop-forest" />
        </linearGradient>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="stop-paper" />
          <stop offset="100%" className="stop-parchment" />
        </linearGradient>
        <linearGradient id={`${id}-amber`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" className="stop-amber-soft" />
          <stop offset="100%" className="stop-amber" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width={W - 40} height={H - 40} rx="40" fill={`url(#${id}-dots)`} opacity="0.7" />
      <circle cx={W / 2} cy={H / 2} r="170" fill={`url(#${id}-glow)`} />
      <g className="art-spin">
        <ellipse
          cx={W / 2}
          cy={H / 2}
          rx="200"
          ry="70"
          className="fill-transparent stroke-ink-muted"
          strokeOpacity="0.3"
          transform={`rotate(-14 ${W / 2} ${H / 2})`}
        />
      </g>
      <ellipse
        cx={W / 2}
        cy={H / 2 + 10}
        rx="160"
        ry="54"
        className="fill-transparent stroke-ink-accent"
        strokeOpacity="0.28"
        transform={`rotate(10 ${W / 2} ${H / 2})`}
      />
    </>
  );
}

// A small 3D icon block (pine-to-surface with a lit edge), floating.
function Chip({ id, x, y, icon: Icon, size = 56, delay = 0 }) {
  return (
    <g className="art-float" style={{ "--float-delay": `${delay}s` }}>
      <rect
        x={x}
        y={y + 5}
        width={size}
        height={size}
        rx={size * 0.28}
        className="fill-surface"
        opacity="0.6"
      />
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={size * 0.28}
        fill={`url(#${id}-tile)`}
        className="stroke-ink-muted"
        strokeOpacity="0.35"
      />
      <Icon
        x={x + size * 0.25}
        y={y + size * 0.25}
        width={size * 0.5}
        height={size * 0.5}
        className="text-ink-accent"
        strokeWidth={1.75}
      />
    </g>
  );
}

function Bar({ x, y, w, h = 8, className = "fill-ink-muted", opacity = 0.5 }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} className={className} opacity={opacity} />;
}

/* -------------------------------------------------------------- Opportunities: discovery */
function DiscoverArt() {
  const id = "art-discover";
  return (
    <>
      <Backdrop id={id} />
      {/* Back record */}
      <g transform="rotate(-9 210 150)">
        <rect
          x="96"
          y="86"
          width="230"
          height="140"
          rx="20"
          fill={`url(#${id}-tile)`}
          className="stroke-ink-muted"
          strokeOpacity="0.3"
        />
        <Bar x={120} y={112} w={110} className="fill-lime" opacity={0.55} />
        <Bar x={120} y={132} w={160} />
        <Bar x={120} y={150} w={130} />
      </g>
      {/* Front record */}
      <g className="art-float" style={{ "--float-delay": "-1.5s" }}>
        <rect
          x="128"
          y="134"
          width="248"
          height="164"
          rx="22"
          className="fill-surface"
          opacity="0.55"
          transform="translate(6 12)"
        />
        <rect x="128" y="134" width="248" height="164" rx="22" fill={`url(#${id}-paper)`} />
        <circle cx="170" cy="178" r="22" fill={`url(#${id}-tile)`} />
        <CATEGORY_ICONS.scholarship
          x={158}
          y={166}
          width={24}
          height={24}
          className="text-ink-accent"
          strokeWidth={1.75}
        />
        <Bar x={204} y={166} w={120} h={10} className="fill-surface" opacity={0.85} />
        <Bar x={204} y={184} w={84} className="fill-ink-muted" opacity={0.8} />
        <Bar x={150} y={218} w={200} className="fill-ink-muted" opacity={0.45} />
        <Bar x={150} y={234} w={160} className="fill-ink-muted" opacity={0.45} />
        <rect
          x="150"
          y="256"
          width="132"
          height="26"
          rx="13"
          className="fill-success-tint stroke-surface-raised"
          strokeOpacity="0.5"
        />
        <CircleCheck
          x={158}
          y={262}
          width={14}
          height={14}
          className="text-surface-raised"
          strokeWidth={2.25}
        />
        <Bar x={178} y={265} w={92} h={8} className="fill-surface-raised" opacity={0.7} />
      </g>
      {/* Magnifier with a confirmed check inside the lens */}
      <g className="art-float" style={{ "--float-delay": "-3s" }}>
        <rect
          x="355"
          y="178"
          width="20"
          height="86"
          rx="10"
          className="fill-lime"
          transform="rotate(-42 365 221)"
        />
        <circle cx="336" cy="150" r="54" className="fill-ink" fillOpacity="0.12" />
        <circle cx="336" cy="150" r="54" className="fill-transparent stroke-ink-accent" strokeWidth="11" />
        <circle
          cx="336"
          cy="150"
          r="40"
          className="fill-transparent stroke-ink"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <BadgeCheck x={316} y={130} width={40} height={40} className="text-ink-accent" strokeWidth={1.75} />
      </g>
      {/* The four categories */}
      <Chip id={id} x={34} y={42} icon={CATEGORY_ICONS.scholarship} delay={0} />
      <Chip id={id} x={396} y={40} icon={CATEGORY_ICONS.course} size={50} delay={-2} />
      <Chip id={id} x={40} y={254} icon={CATEGORY_ICONS.tech_program} size={50} delay={-4} />
      <Chip id={id} x={404} y={286} icon={CATEGORY_ICONS.resource} size={48} delay={-5.5} />
    </>
  );
}

const ART = {
  discover: DiscoverArt,
};

// Pages whose picture is a realistic product view in HTML (ProductScenes.jsx), not a drawing.
const SCENES = {
  assistant: AssistantScene,
  flow: ArchitectureScene,
  journey: CoverageScene,
};

/** The illustration for a page header, turning slightly towards the pointer. */
export function HeaderArt({ name, className }) {
  const ref = usePointerTilt();
  const Drawing = ART[name];
  const Scene = SCENES[name];
  if (!Drawing && !Scene) return null;
  return (
    <div aria-hidden="true" className={`rise-fade ${className ?? ""}`} style={{ "--rise-delay": "160ms" }}>
      {Scene ? (
        <div ref={ref} className="scene-tilt">
          <Scene />
        </div>
      ) : (
        <div ref={ref} className="header-art">
          <svg viewBox={`0 0 ${W} ${H}`} focusable="false">
            <Drawing />
          </svg>
        </div>
      )}
    </div>
  );
}
