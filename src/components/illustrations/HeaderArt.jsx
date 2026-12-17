import {
  ArrowRight,
  BadgeCheck,
  CircleCheck,
  Compass,
  Globe2,
  MessagesSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { CATEGORY_ICONS } from "../opportunity/categoryIcons.js";
import { usePointerTilt } from "../../hooks/usePointerTilt.js";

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
          <circle cx="2" cy="2" r="1.2" className="fill-sage" opacity="0.28" />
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
          className="fill-transparent stroke-sage"
          strokeOpacity="0.3"
          transform={`rotate(-14 ${W / 2} ${H / 2})`}
        />
      </g>
      <ellipse
        cx={W / 2}
        cy={H / 2 + 10}
        rx="160"
        ry="54"
        className="fill-transparent stroke-amber"
        strokeOpacity="0.28"
        transform={`rotate(10 ${W / 2} ${H / 2})`}
      />
    </>
  );
}

// A small 3D icon block (pine-to-forest with a lit edge), floating.
function Chip({ id, x, y, icon: Icon, size = 56, delay = 0 }) {
  return (
    <g className="art-float" style={{ "--float-delay": `${delay}s` }}>
      <rect
        x={x}
        y={y + 5}
        width={size}
        height={size}
        rx={size * 0.28}
        className="fill-forest"
        opacity="0.6"
      />
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={size * 0.28}
        fill={`url(#${id}-tile)`}
        className="stroke-sage"
        strokeOpacity="0.35"
      />
      <Icon
        x={x + size * 0.25}
        y={y + size * 0.25}
        width={size * 0.5}
        height={size * 0.5}
        className="text-amber"
        strokeWidth={1.75}
      />
    </g>
  );
}

function Bar({ x, y, w, h = 8, className = "fill-sage", opacity = 0.5 }) {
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
          className="stroke-sage"
          strokeOpacity="0.3"
        />
        <Bar x={120} y={112} w={110} className="fill-amber" opacity={0.55} />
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
          className="fill-forest"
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
          className="text-amber"
          strokeWidth={1.75}
        />
        <Bar x={204} y={166} w={120} h={10} className="fill-forest" opacity={0.85} />
        <Bar x={204} y={184} w={84} className="fill-sage" opacity={0.8} />
        <Bar x={150} y={218} w={200} className="fill-sage" opacity={0.45} />
        <Bar x={150} y={234} w={160} className="fill-sage" opacity={0.45} />
        <rect
          x="150"
          y="256"
          width="132"
          height="26"
          rx="13"
          className="fill-moss-tint stroke-pine"
          strokeOpacity="0.5"
        />
        <CircleCheck x={158} y={262} width={14} height={14} className="text-pine" strokeWidth={2.25} />
        <Bar x={178} y={265} w={92} h={8} className="fill-pine" opacity={0.7} />
      </g>
      {/* Magnifier with a confirmed check inside the lens */}
      <g className="art-float" style={{ "--float-delay": "-3s" }}>
        <rect
          x="355"
          y="178"
          width="20"
          height="86"
          rx="10"
          className="fill-amber"
          transform="rotate(-42 365 221)"
        />
        <circle cx="336" cy="150" r="54" className="fill-ivory" fillOpacity="0.12" />
        <circle cx="336" cy="150" r="54" className="fill-transparent stroke-amber" strokeWidth="11" />
        <circle
          cx="336"
          cy="150"
          r="40"
          className="fill-transparent stroke-ivory"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <BadgeCheck x={316} y={130} width={40} height={40} className="text-amber" strokeWidth={1.75} />
      </g>
      {/* The four categories */}
      <Chip id={id} x={34} y={42} icon={CATEGORY_ICONS.scholarship} delay={0} />
      <Chip id={id} x={396} y={40} icon={CATEGORY_ICONS.course} size={50} delay={-2} />
      <Chip id={id} x={40} y={254} icon={CATEGORY_ICONS.tech_program} size={50} delay={-4} />
      <Chip id={id} x={404} y={286} icon={CATEGORY_ICONS.resource} size={48} delay={-5.5} />
    </>
  );
}

/* -------------------------------------------------------------- Assistant: conversation */
function AssistantArt() {
  const id = "art-assistant";
  return (
    <>
      <Backdrop id={id} />
      {/* Conversation window */}
      <rect
        x="52"
        y="54"
        width="300"
        height="272"
        rx="24"
        className="fill-forest"
        opacity="0.55"
        transform="translate(8 14)"
      />
      <rect
        x="52"
        y="54"
        width="300"
        height="272"
        rx="24"
        fill={`url(#${id}-tile)`}
        className="stroke-sage"
        strokeOpacity="0.4"
      />
      <circle cx="78" cy="80" r="5" className="fill-amber" />
      <circle cx="96" cy="80" r="5" className="fill-sage" opacity="0.6" />
      <circle cx="114" cy="80" r="5" className="fill-sage" opacity="0.6" />
      <Bar x={250} y={76} w={78} className="fill-sage" opacity={0.35} />
      <line x1="52" y1="102" x2="352" y2="102" className="stroke-sage" strokeOpacity="0.3" />
      {/* Visitor's question */}
      <g className="art-float" style={{ "--float-delay": "-1s" }}>
        <rect x="186" y="118" width="148" height="44" rx="18" fill={`url(#${id}-amber)`} />
        <Bar x={202} y={132} w={96} className="fill-forest" opacity={0.75} />
        <Bar x={202} y={146} w={60} h={6} className="fill-forest" opacity={0.5} />
      </g>
      {/* Answer with a sourced record */}
      <g className="art-float" style={{ "--float-delay": "-3.5s" }}>
        <rect x="70" y="176" width="220" height="100" rx="18" fill={`url(#${id}-paper)`} />
        <Bar x={86} y={192} w={150} className="fill-forest" opacity={0.75} />
        <Bar x={86} y={206} w={110} className="fill-sage" opacity={0.8} />
        <rect
          x="86"
          y="222"
          width="188"
          height="40"
          rx="12"
          className="fill-parchment stroke-sage"
          strokeOpacity="0.6"
        />
        <CATEGORY_ICONS.course x={96} y={232} width={20} height={20} className="text-pine" strokeWidth={2} />
        <Bar x={124} y={236} w={90} className="fill-forest" opacity={0.6} />
        <CircleCheck x={246} y={232} width={20} height={20} className="text-pine" strokeWidth={2} />
      </g>
      {/* Typing */}
      <rect x="70" y="288" width="74" height="26" rx="13" className="fill-forest" opacity="0.8" />
      {[90, 107, 124].map((cx, i) => (
        <circle
          key={cx}
          cx={cx}
          cy="301"
          r="4"
          className="art-pulse fill-amber"
          style={{ "--float-delay": `${i * 0.3}s` }}
        />
      ))}
      {/* The two agents */}
      <path
        d="M352 150 C 384 150, 392 130, 402 124"
        className="fill-transparent stroke-amber"
        strokeWidth="2"
        strokeOpacity="0.7"
      />
      <path
        d="M404 160 C 430 200, 430 236, 414 262"
        className="fill-transparent stroke-amber"
        strokeWidth="2"
        strokeOpacity="0.7"
      />
      <circle
        cx="406"
        cy="122"
        r="40"
        className="art-pulse fill-transparent stroke-amber"
        strokeWidth="1.5"
      />
      <circle cx="406" cy="122" r="38" fill={`url(#${id}-amber)`} />
      <MessagesSquare x={388} y={104} width={36} height={36} className="text-forest" strokeWidth={1.75} />
      <circle
        cx="408"
        cy="282"
        r="30"
        className="art-pulse fill-transparent stroke-sage"
        strokeWidth="1.5"
        style={{ "--float-delay": "1.4s" }}
      />
      <circle
        cx="408"
        cy="282"
        r="28"
        fill={`url(#${id}-tile)`}
        className="stroke-amber"
        strokeOpacity="0.7"
      />
      <Search x={394} y={268} width={28} height={28} className="text-amber" strokeWidth={1.75} />
      <Sparkles x={440} y={62} width={22} height={22} className="art-float text-amber" strokeWidth={1.75} />
    </>
  );
}

/* -------------------------------------------------------------- How it works: data → agents → browser */
function FlowArt() {
  const id = "art-flow";
  return (
    <>
      <Backdrop id={id} />
      <defs>
        <marker
          id={`${id}-head`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 0 L10 5 L0 10 z" className="fill-amber" />
        </marker>
      </defs>
      {/* Verified data */}
      <g className="art-float" style={{ "--float-delay": "-0.5s" }}>
        <rect x="40" y="132" width="96" height="120" className="fill-pine" />
        <ellipse cx="88" cy="252" rx="48" ry="16" className="fill-pine" />
        <ellipse
          cx="88"
          cy="172"
          rx="48"
          ry="16"
          className="fill-transparent stroke-amber"
          strokeOpacity="0.5"
        />
        <ellipse
          cx="88"
          cy="212"
          rx="48"
          ry="16"
          className="fill-transparent stroke-amber"
          strokeOpacity="0.5"
        />
        <ellipse cx="88" cy="132" rx="48" ry="16" fill={`url(#${id}-amber)`} />
        <circle cx="128" cy="244" r="18" fill={`url(#${id}-paper)`} />
        <BadgeCheck x={116} y={232} width={24} height={24} className="text-pine" strokeWidth={2} />
      </g>
      {/* Agent network */}
      <path
        d="M140 180 C 170 160, 186 140, 208 132"
        className="fill-transparent stroke-amber"
        strokeWidth="2.5"
        markerEnd={`url(#${id}-head)`}
      />
      <line x1="240" y1="146" x2="240" y2="226" className="stroke-sage" strokeOpacity="0.7" strokeWidth="2" />
      <line
        x1="240"
        y1="130"
        x2="296"
        y2="186"
        className="stroke-sage"
        strokeOpacity="0.5"
        strokeWidth="1.5"
      />
      <line
        x1="240"
        y1="246"
        x2="296"
        y2="190"
        className="stroke-sage"
        strokeOpacity="0.5"
        strokeWidth="1.5"
      />
      <circle
        cx="240"
        cy="122"
        r="34"
        className="art-pulse fill-transparent stroke-amber"
        strokeWidth="1.5"
      />
      <circle cx="240" cy="122" r="30" fill={`url(#${id}-amber)`} />
      <MessagesSquare x={226} y={108} width={28} height={28} className="text-forest" strokeWidth={1.75} />
      <circle
        cx="240"
        cy="250"
        r="26"
        fill={`url(#${id}-tile)`}
        className="stroke-amber"
        strokeOpacity="0.7"
      />
      <Search x={228} y={238} width={24} height={24} className="text-amber" strokeWidth={1.75} />
      <circle cx="298" cy="188" r="12" className="fill-sage" opacity="0.8" />
      <Globe2 x={290} y={180} width={16} height={16} className="text-forest" strokeWidth={2} />
      {/* The browser */}
      <path
        d="M272 254 C 300 280, 320 276, 336 262"
        className="fill-transparent stroke-amber"
        strokeWidth="2.5"
        markerEnd={`url(#${id}-head)`}
      />
      <g className="art-float" style={{ "--float-delay": "-2.5s" }}>
        <rect
          x="330"
          y="104"
          width="124"
          height="176"
          rx="18"
          className="fill-forest"
          opacity="0.55"
          transform="translate(6 12)"
        />
        <rect x="330" y="104" width="124" height="176" rx="18" fill={`url(#${id}-paper)`} />
        <path
          d="M330 122 a18 18 0 0 1 18 -18 h88 a18 18 0 0 1 18 18 v10 h-124 z"
          className="fill-parchment"
        />
        <circle cx="346" cy="119" r="3.5" className="fill-amber" />
        <circle cx="358" cy="119" r="3.5" className="fill-sage" />
        <circle cx="370" cy="119" r="3.5" className="fill-sage" />
        <Bar x={346} y={148} w={88} h={9} className="fill-forest" opacity={0.8} />
        <Bar x={346} y={164} w={64} className="fill-sage" opacity={0.8} />
        <rect x="346" y="184" width="92" height="38" rx="10" className="fill-moss-tint" />
        <ShieldCheck x={354} y={192} width={22} height={22} className="text-pine" strokeWidth={2} />
        <Bar x={382} y={199} w={46} className="fill-pine" opacity={0.6} />
        <rect x="346" y="236" width="92" height="28" rx="14" fill={`url(#${id}-amber)`} />
        <ArrowRight x={384} y={242} width={16} height={16} className="text-forest" strokeWidth={2.5} />
      </g>
    </>
  );
}

/* -------------------------------------------------------------- About: the path to a next step */
function JourneyArt() {
  const id = "art-journey";
  return (
    <>
      <Backdrop id={id} />
      {/* A map tile in perspective */}
      <path
        d="M40 236 L240 128 L440 236 L240 344 Z"
        className="fill-forest"
        opacity="0.6"
        transform="translate(0 12)"
      />
      <path
        d="M40 236 L240 128 L440 236 L240 344 Z"
        fill={`url(#${id}-tile)`}
        className="stroke-sage"
        strokeOpacity="0.4"
      />
      {[0.2, 0.4, 0.6, 0.8].map((t) => (
        <g key={t} className="stroke-sage" strokeOpacity="0.18">
          <line x1={40 + 200 * t} y1={236 - 108 * t} x2={240 + 200 * t} y2={344 - 108 * t} />
          <line x1={240 - 200 * t} y1={128 + 108 * t} x2={440 - 200 * t} y2={236 + 108 * t} />
        </g>
      ))}
      {/* The route, from a first question to a destination */}
      <path
        d="M110 252 C 160 300, 214 300, 236 262 S 300 196, 338 206"
        className="fill-transparent stroke-forest"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M110 252 C 160 300, 214 300, 236 262 S 300 196, 338 206"
        className="fill-transparent stroke-amber"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="110" cy="252" r="9" className="fill-ivory stroke-amber" strokeWidth="3" />
      {/* Milestones */}
      <g className="art-float" style={{ "--float-delay": "-1s" }}>
        <circle cx="176" cy="280" r="20" fill={`url(#${id}-paper)`} />
        <Users x={164} y={268} width={24} height={24} className="text-pine" strokeWidth={2} />
      </g>
      <g className="art-float" style={{ "--float-delay": "-2.6s" }}>
        <circle cx="262" cy="228" r="20" fill={`url(#${id}-paper)`} />
        <CATEGORY_ICONS.course x={250} y={216} width={24} height={24} className="text-pine" strokeWidth={2} />
      </g>
      {/* Destination pin */}
      <ellipse cx="338" cy="210" rx="22" ry="8" className="fill-forest" opacity="0.6" />
      <circle cx="338" cy="210" r="16" className="art-pulse fill-transparent stroke-amber" strokeWidth="2" />
      <g className="art-float" style={{ "--float-delay": "-3.5s" }}>
        <path
          d="M338 92 C 362 92, 376 110, 376 128 C 376 154, 338 196, 338 196 C 338 196, 300 154, 300 128 C 300 110, 314 92, 338 92 Z"
          fill={`url(#${id}-amber)`}
        />
        <circle cx="338" cy="128" r="20" className="fill-forest" />
        <CATEGORY_ICONS.scholarship
          x={326}
          y={116}
          width={24}
          height={24}
          className="text-amber"
          strokeWidth={1.75}
        />
      </g>
      {/* Compass */}
      <g className="art-float" style={{ "--float-delay": "-4.5s" }}>
        <circle
          cx="96"
          cy="104"
          r="44"
          fill={`url(#${id}-tile)`}
          className="stroke-sage"
          strokeOpacity="0.4"
        />
        <circle
          cx="96"
          cy="104"
          r="36"
          className="art-spin fill-transparent stroke-amber"
          strokeOpacity="0.6"
          strokeDasharray="2 7"
        />
        <Compass x={74} y={82} width={44} height={44} className="text-amber" strokeWidth={1.5} />
      </g>
      <Sparkles x={404} y={70} width={24} height={24} className="art-float text-amber" strokeWidth={1.75} />
    </>
  );
}

const ART = {
  discover: DiscoverArt,
  assistant: AssistantArt,
  flow: FlowArt,
  journey: JourneyArt,
};

/** The illustration for a page header, turning slightly towards the pointer. */
export function HeaderArt({ name, className }) {
  const ref = usePointerTilt();
  const Drawing = ART[name];
  if (!Drawing) return null;
  return (
    <div aria-hidden="true" className={`rise-fade ${className ?? ""}`} style={{ "--rise-delay": "160ms" }}>
      <div ref={ref} className="header-art">
        <svg viewBox={`0 0 ${W} ${H}`} focusable="false">
          <Drawing />
        </svg>
      </div>
    </div>
  );
}
