"use client";
import { useRef, useState } from "react";
import { motion } from "motion/react";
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

function Export({ cbom }: { cbom: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => dialog.current?.showModal()}>
        <Download size={16} />
        Export CBOM
      </button>
      <dialog
        ref={dialog}
        aria-label="CBOM preview"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className="flex items-center justify-between">
            <b>CycloneDX 1.7 · cbom.json</b>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X size={18} />
            </button>
          </div>
          <pre>{cbom}</pre>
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
    </>
  );
}

function Strands({
  group,
  active,
  onHover,
}: {
  group: number;
  active: string;
  onHover: (name: string) => void;
}) {
  const colors = group
    ? ["#06947e", "#49b98d", "#9abc3b", "#178062"]
    : ["#207fcd", "#57b3ec", "#15bec0", "#008a89"];
  return (
    <svg className="strands" aria-hidden viewBox="0 0 439 160" preserveAspectRatio="none">
      <defs>
        <linearGradient id={"ink" + group}>
          {colors.map((color, i) => (
            <stop key={color} offset={[0, 0.32, 0.68, 1][i]} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      {groups[group].sources.map(({ name, calls }, i) => {
        const y = i ? 120 : 40;
        return (
          <g
            key={name}
            opacity={!active || active === name ? 1 : 0.18}
            onPointerEnter={() => onHover(name)}
            onPointerLeave={() => onHover("")}
          >
            {Array.from({ length: calls }, (_, j) => {
              const mid = (i ? 59 : 84) + 6 * j;
              const control = i ? 108 + 25 * j : 170.5 - 25 * j;
              const path = `M10 ${y} C116 ${y} ${control} ${mid} 232 ${mid} C310 ${mid} 330 80 404 80`;
              return (
                <g key={j} fill="none">
                  <path d={path} stroke="transparent" strokeWidth={9} />
                  <path d={path} stroke={`url(#ink${group})`} strokeWidth="1.8" />
                </g>
              );
            })}
            <circle cx="10" cy={y} r="5" fill="white" stroke={colors[0]} strokeWidth="1.5" />
            <circle cx="10" cy={y} r="2.6" fill={colors[0]} />
          </g>
        );
      })}
      <circle cx="404" cy="80" r="6.25" fill="white" stroke={colors[3]} strokeWidth="1.5" />
      <circle cx="404" cy="80" r="3.85" fill={colors[3]} />
    </svg>
  );
}

export function Inventory({ cbom }: { cbom: string }) {
  const [list, setList] = useState(false);
  const [hover, setHover] = useState("");
  const [pinned, setPinned] = useState("");
  const active = hover || pinned;
  return (
    <div className="inventory relative text-left">
      <div className="toolbar">
        <div>
          <Layers size={21} />
          <b>Cryptographic inventory</b>
          <span>14 call sites  ·  6 packages</span>
        </div>
        <div>
          <div className="switch">
            {["Map", "List"].map((mode, i) => (
              <button key={mode} aria-pressed={list === !!i} onClick={() => setList(!!i)}>
                {list === !!i && <motion.span layoutId="mode" />}
                {i ? <List size={15} /> : <Split size={15} />}
                {mode}
              </button>
            ))}
          </div>
          <Export cbom={cbom} />
        </div>
      </div>
      <div className="map" data-list={list}>
        <div className="legend">
          <span>Current use</span>
          <span>Call sites</span>
          <span>Migration target</span>
        </div>
        {groups.map(({ sources, standard, target, purpose }, i) => {
          const Icon = i ? Pencil : KeyRound;
          const selected = sources.some((s) => s.name === active);
          const link = (
            <a href={`https://csrc.nist.gov/pubs/fips/${standard}/final`}>
              {target}
              <span>·  FIPS {standard}</span>
              <ArrowUpRight size={15} />
            </a>
          );
          return (
            <div className="pair" key={target}>
              <div>
                {sources.map(({ name, location, calls }) => (
                  <div className="algorithm" key={name}>
                    <button
                      onPointerEnter={() => setHover(name)}
                      onPointerLeave={() => setHover("")}
                      onFocus={() => setHover(name)}
                      onBlur={() => setHover("")}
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
                  <Strands group={i} active={selected ? active : ""} onHover={setHover} />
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
          PR #491 · feat/checkout-webhooks
        </code>
        <code>
          <FileText size={16} />
          CycloneDX 1.7 · cbom.json
        </code>
      </div>
    </div>
  );
}
