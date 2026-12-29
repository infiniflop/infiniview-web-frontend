"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { useCompact } from "./interaction";
import {
  ArrowUpRight,
  Download,
  FileText,
  GitBranch,
  KeyRound,
  Layers,
  List,
  Pencil,
  Split,
  X,
} from "lucide-react";

import { groups } from "@/lib/site/inventory";

function Preview({ cbom, onClose }: { cbom: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const top = window.scrollY;
    modal.showModal();
    const dismiss = () => modal.close();
    // WebKit can move the viewport even with the root overflow lock applied.
    function keepPosition() {
      if (modal?.open && window.scrollY !== top) window.scrollTo({ top, behavior: "instant" });
    }
    window.addEventListener("popstate", dismiss);
    window.addEventListener("scroll", keepPosition);
    return () => {
      window.removeEventListener("popstate", dismiss);
      window.removeEventListener("scroll", keepPosition);
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="CBOM preview"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div>
        <div className="flex items-center justify-between">
          <b>
            CycloneDX 1.7 <span>cbom.json</span>
          </b>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <pre tabIndex={0}>{cbom}</pre>
        <a
          className="primary"
          href={"data:application/json;charset=utf-8," + encodeURIComponent(cbom)}
          download="cbom.json"
        >
          <Download size={16} />
          Download cbom.json
        </a>
      </div>
    </dialog>
  );
}

function Strands({
  group,
  active,
  onHover,
  compact = false,
}: {
  compact?: boolean;
  group: number;
  active: string;
  onHover: (name: string) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const visible = useInView(svg);
  useEffect(() => {
    if (!visible || !svg.current) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const dots = svg.current.querySelectorAll<SVGCircleElement>(".signal");
    // Sample one strand per source on entry. The browser interpolates
    // transforms in SVG coordinates, with no per-frame path or layout reads.
    const paths = Array.from(dots, (dot) => {
      const path = dot.previousElementSibling as SVGPathElement;
      const length = path.getTotalLength();
      return Array.from({ length: 49 }, (_, i) => {
        const { x, y } = path.getPointAtLength(length * i / 48);
        return {
          transform: `translate(${x}px, ${y}px)`,
          opacity: Math.min(1, i / 4, (48 - i) / 4),
          offset: i / 72,
        };
      });
    });
    let animations: Animation[] = [];
    function sync() {
      animations.forEach((animation) => animation.cancel());
      if (reduced.matches) return;
      animations = paths.map((frames, i) => dots[i].animate(frames, {
        duration: 4200,
        delay: 850 + group * 650 + i * 1960,
        iterations: Infinity,
      }));
    }
    sync();
    reduced.addEventListener("change", sync);
    return () => {
      reduced.removeEventListener("change", sync);
      animations.forEach((animation) => animation.cancel());
    };
  }, [group, visible]);
  const colors = group
    ? ["#06947e", "#49b98d", "#9abc3b", "#178062"]
    : ["#207fcd", "#57b3ec", "#15bec0", "#008a89"];
  const gradient = (compact ? "mobile-ink" : "ink") + group;
  const stops = compact ? [colors[0], colors[2], colors[3]] : colors;
  const offsets = compact ? [0, 0.58, 1] : [0, 0.32, 0.68, 1];
  const start = compact ? 54 : 10;
  const end = compact ? [54, 149] : [404, 80];
  return (
    <svg
      ref={svg}
      className={compact ? "strands compact" : "strands"}
      aria-hidden
      viewBox={compact ? "0 0 60 190" : "0 0 439 160"}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradient} x2={compact ? 0 : 1} y2={compact ? 1 : 0}>
          {stops.map((color, i) => (
            <stop key={color} offset={offsets[i]} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      {groups[group].sources.map(({ name, calls }, i) => {
        const y = compact ? 31 + i * 59 : 40 + i * 80;
        return (
          <g
            key={name}
            opacity={compact || !active || active === name ? 1 : 0.18}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") onHover(name);
            }}
            onPointerLeave={() => onHover("")}
          >
            {Array.from({ length: calls }, (_, j) => {
              const mid = (i ? 59 : 84) + 6 * j;
              const control = i ? 108 + 25 * j : 170.5 - 25 * j;
              const x = 3 + 20 * i + 5 * j;
              const path = compact
                ? `M54 ${y} C${x} ${y} ${x} ${y + 22} ${x} ${y + 32} C${x} 137 34 149 54 149`
                : `M10 ${y} C116 ${y} ${control} ${mid} 232 ${mid} C310 ${mid} 330 80 404 80`;
              return (
                <g key={j} fill="none">
                  <path d={path} stroke="transparent" strokeWidth={9} />
                  <path d={path} stroke={`url(#${gradient})`} strokeWidth={compact ? (active === name ? 2.2 : 1.45) : 1.8} />
                  {j === 1 && (
                    <circle
                      className="signal"
                      r={compact ? 2.6 : 3.6}
                      opacity="0"
                      fill={colors[3]}
                      stroke="white"
                      strokeWidth="1.1"
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}
            <circle
              cx={start}
              cy={y}
              r={compact ? 4.3 : 5}
              fill="white"
              stroke={colors[0]}
              strokeWidth={compact ? 1.4 : 1.5}
            />
            <circle cx={start} cy={y} r={compact ? 2.1 : 2.6} fill={colors[0]} />
          </g>
        );
      })}
      <circle
        cx={end[0]}
        cy={end[1]}
        r={compact ? 4.3 : 6.25}
        fill="white"
        stroke={colors[3]}
        strokeWidth={compact ? 1.4 : 1.5}
      />
      <circle cx={end[0]} cy={end[1]} r={compact ? 2.1 : 3.85} fill={colors[3]} />
      {/* Reveal the original paths without repainting their strokes each frame. */}
      {!compact && <rect className="strand-cover" width="100%" height="100%" fill="white" pointerEvents="none" />}
    </svg>
  );
}

export function Inventory({ cbom }: { cbom: string }) {
  const compact = useCompact(720);
  const map = useRef<HTMLDivElement>(null);
  const entered = useInView(map, { once: true, amount: 0.15 });
  const trigger = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState(false);
  const [list, setList] = useState(false);
  const [hover, setHover] = useState("");
  const [focus, setFocus] = useState("");
  const [pinned, setPinned] = useState("");
  const active = hover || focus || pinned;

  useEffect(() => {
    if (!list) return;
    const mobile = matchMedia("(max-width: 720px)");
    const showMap = () => setList(false);
    mobile.addEventListener("change", showMap);
    return () => mobile.removeEventListener("change", showMap);
  }, [list]);

  const controls = (
    <div className="inventory-controls">
      <div className="switch" data-list={list}>
        {["Map", "List"].map((mode, i) => (
          <button
            key={mode}
            aria-pressed={list === !!i}
            onClick={() => {
              setHover("");
              setList(!!i);
            }}
          >
            {i ? <List size={15} /> : <Split size={15} />}
            {mode}
          </button>
        ))}
      </div>
      <button
        ref={trigger}
        aria-haspopup="dialog"
        onClick={(e) => {
          // WebKit doesn't focus clicked buttons. Give the dialog a return target.
          e.currentTarget.focus({ preventScroll: true });
          setPreview(true);
        }}
      >
        <Download size={16} />
        Export CBOM
      </button>
      <small className="paid-note">Paid plans</small>
    </div>
  );
  return (
    <div className="inventory relative text-left">
      <div className="toolbar">
        <div>
          <Layers size={21} />
          <b>Cryptographic inventory</b>
          <span>14 call sites <span>6 packages</span></span>
        </div>
        {!compact && controls}
      </div>
      <div className="map" ref={map} data-list={list} data-entered={entered}>
        <div className="legend">
          <span>Current use</span>
          <span>Call sites</span>
          <span>Migration target</span>
        </div>
        {groups.map(({ sources, standard, target, purpose }, i) => {
          const Icon = i ? Pencil : KeyRound;
          const selected = sources.some((s) => s.name === active);
          const strands = { group: i, active: selected ? active : "", onHover: setHover };
          const link = (
            <a href={`https://csrc.nist.gov/pubs/fips/${standard}/final`}>
              {target}
              <span>FIPS {standard}</span>
              <ArrowUpRight size={15} />
            </a>
          );
          return (
            <div className="pair" key={target}>
              <div>
                {sources.map(({ name, location, calls }) => (
                  <div className="algorithm" key={name}>
                    <button
                      onPointerEnter={(e) => {
                        if (e.pointerType !== "touch") setHover(name);
                      }}
                      onPointerLeave={() => setHover("")}
                      onFocus={(e) => {
                        if (e.currentTarget.matches(":focus-visible")) setFocus(name);
                      }}
                      onBlur={() => setFocus("")}
                      onClick={() => setPinned(pinned === name ? "" : name)}
                      aria-pressed={pinned === name}
                      data-active={active === name}
                    >
                      <Icon size={19} />
                      <span>
                        {name}
                        <code>{location}</code>
                      </span>
                      <strong>{calls}</strong>
                    </button>
                    {list && link}
                  </div>
                ))}
              </div>
              {!list && (
                <>
                  <Strands {...strands} />
                  <Strands {...strands} compact />
                  <div className="target" data-active={selected}>
                    {link}
                    {purpose}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="format">
        <code>
          <GitBranch size={16} />
          PR #507 <span>feat/signed-invitations</span>
        </code>
        <code>
          <FileText size={16} />
          CycloneDX 1.7 <span>cbom.json</span>
        </code>
      </div>
      {compact && controls}
      {preview && (
        <Preview
          cbom={cbom}
          onClose={() => {
            setPreview(false);
            // Crossing the mobile breakpoint can replace the original opener.
            trigger.current?.focus();
          }}
        />
      )}
    </div>
  );
}
