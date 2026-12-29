"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Ellipsis,
  List,
  Lock,
  Maximize,
  Minimize,
  PanelsTopLeft,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Terminal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Mark } from "./brand";

const trace = [
  { at: 0, label: "Open calendar", Icon: PanelsTopLeft },
  { at: 3, label: "Move Design sync to Wed 16", Icon: CalendarDays },
  { at: 5, label: "PATCH /events/42", Icon: ArrowLeftRight, status: 200 },
  { at: 8, label: "Expected 1 meeting, found 2", Icon: Terminal },
];
const filters = [
  { name: "All events", Icon: List, rows: trace },
  {
    name: "Network",
    Icon: ArrowLeftRight,
    rows: [
      { at: 0, label: "GET /events", Icon: ArrowLeftRight, status: 200 },
      trace[2],
      { at: 7, label: "GET /events?week=38", Icon: ArrowLeftRight, status: 200 },
    ],
  },
  {
    name: "Terminal",
    Icon: Terminal,
    rows: [
      { at: 0, label: "Calendar ready", Icon: Terminal },
      { at: 3, label: "Drag event 42 → Wed", Icon: Terminal },
      trace[3],
    ],
  },
];
const time = (t: number) => "00:" + String(Math.floor(t)).padStart(2, "0");

function Calendar({ second }: { second: number }) {
  const moved = second >= 3;
  return (
    <div className="calendar">
      <div className="address">
        <span>
          <ChevronLeft size={15} />
          <ChevronRight size={15} />
          <RotateCcw size={13} />
        </span>
        <code>
          <Lock size={12} />
          localhost:3000/calendar
        </code>
        <Ellipsis size={16} />
      </div>
      <div className="week">
        <span>
          <CalendarDays size={19} />
          September 2026
        </span>
        <span>
          <span>Today</span>
          <ChevronLeft size={14} />
          <ChevronRight size={14} />
          Week <ChevronDown size={13} />
        </span>
      </div>
      <div className="days">
        <span>UTC</span>
        {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
          <span key={d}>
            {d}  <b>{14 + i}</b>
          </span>
        ))}
      </div>
      <div className="lanes">
        <div className="hours">
          {["9 AM", "10 AM", "11 AM", "12 PM"].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div>
          <div className="appointment planning">
            <b>Planning</b>9 – 10:15 AM
          </div>
        </div>
        <div>
          <motion.div
            className="moving-slot"
            initial={false}
            animate={{ x: moved ? "calc(100% + 1px)" : "calc(0% + 0px)" }}
          >
            <div className="appointment sync">
              <b>Design sync</b>10 – 11 AM
            </div>
          </motion.div>
          {second >= 5 && (
            <div className="appointment sync">
              <b>Design sync</b>10 – 11 AM
            </div>
          )}
          {second >= 8 && (
            <div className="duplicate">
              <span>Duplicate ×2</span>
            </div>
          )}
        </div>
        <div />
        <div>
          <div className="appointment focus-time">
            <b>Focus time</b>9 – 10:30 AM
          </div>
          <div className="appointment review">
            <b>PR review</b>11:30 – 12:30
          </div>
        </div>
        <div>
          <div className="appointment retro">
            <b>Retro</b>10:30 – 11:30
          </div>
        </div>
      </div>
    </div>
  );
}

export function Replay() {
  const clock = useMotionValue(8);
  const progress = useTransform(clock, [0, 12], [0, 1]);
  const offset = useTransform(clock, [0, 12], ["0%", "100%"]);
  const [second, setSecond] = useState(8);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [muted, setMuted] = useState(true);
  const range = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const sound = useRef<AudioContext | null>(null);

  useMotionValueEvent(clock, "change", (value) => {
    if (range.current) range.current.value = String(value);
    const next = Math.floor(value);
    if (next === second) return;
    setSecond(next);
    const ctx = sound.current;
    if (playing && !muted && ctx && trace.some((row) => row.at === next)) {
      const tone = ctx.createOscillator(),
        volume = ctx.createGain();
      tone.frequency.value = next === 8 ? 330 : 660;
      tone.connect(volume).connect(ctx.destination);
      volume.gain.setValueAtTime(0.045, ctx.currentTime);
      volume.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
      tone.start();
      tone.stop(ctx.currentTime + 0.1);
    }
  });
  useEffect(() => {
    if (!playing) return;
    const run = animate(clock, 12, {
      duration: (12 - clock.get()) / speed,
      ease: "linear",
      onComplete: () => setPlaying(false),
    });
    return () => run.stop();
  }, [clock, playing, speed]);
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === viewer.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      void sound.current?.close();
    };
  }, []);
  function seek(at: number) {
    setPlaying(false);
    clock.set(at);
  }
  function play() {
    if (clock.get() >= 12) clock.set(0);
    setPlaying(!playing);
  }
  function audio() {
    if (muted) {
      sound.current ??= new AudioContext();
      void sound.current.resume();
    }
    setMuted(!muted);
  }
  async function toggleFullScreen() {
    if (expanded && !document.fullscreenElement) {
      setExpanded(false);
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.fullscreenEnabled && viewer.current) {
      try {
        await viewer.current.requestFullscreen();
      } catch {
        setExpanded(true);
      }
    } else setExpanded(!expanded);
  }
  const full = (
    <button aria-label={expanded ? "Exit full screen" : "Full screen"} onClick={toggleFullScreen}>
      {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
    </button>
  );
  const rows = filters[tab].rows;
  const selected = rows.findLast((row) => row.at <= second);
  return (
    <div
      className="viewer relative text-left"
      ref={viewer}
      data-expanded={expanded}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !document.fullscreenElement) setExpanded(false);
      }}
    >
      <div className="screen">
        <div className="run-title">
          <span>
            <Mark size={24} />
            <b>Browser QA</b>
            <ChevronRight size={15} />
            <span>Reschedule a meeting</span>
          </span>
          <span>
            <span>
              <Lock size={14} />
              Isolated sandbox · Live
            </span>
            <span>Sample run</span>
            {full}
          </span>
        </div>
        <div className="playback flex">
          <Calendar second={second} />
          <div className="inspector">
            <strong className="flex items-center gap-[7px]">
              <CircleAlert size={16} />
              Bug reproduced
            </strong>
            <a href="#findings">
              Meeting appears twice
              <ArrowUpRight size={18} />
            </a>
            <p>
              Moving Design sync to Wednesday leaves <br />
              the original meeting on Tuesday.
            </p>
            <div className="filters flex" role="group" aria-label="Event filters">
              {filters.map(({ name, Icon }, i) => (
                <button key={name} aria-pressed={i === tab} onClick={() => setTab(i)}>
                  <Icon size={15} />
                  {name}
                  {tab === i && <motion.span layoutId="filter" />}
                </button>
              ))}
            </div>
            <div className="events">
              {rows.map(({ at, label, Icon, status }) => (
                <button
                  key={at}
                  onClick={() => seek(at)}
                  aria-current={selected?.at === at}
                  data-failed={at === 8}
                >
                  <code>{time(at)}</code>
                  <Icon size={16} />
                  {status ? (
                    <>
                      <code>{label}</code>
                      <code>{status}</code>
                    </>
                  ) : (
                    label
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="transport">
          <div>
            <button
              aria-label="Previous event"
              onClick={() => seek(trace.findLast((row) => row.at < clock.get())?.at ?? 0)}
            >
              <SkipBack size={17} />
            </button>
            <button className="play" aria-label={playing ? "Pause" : "Play"} onClick={play}>
              {playing ? (
                <Pause size={17} fill="currentColor" />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
            </button>
            <button
              aria-label="Next event"
              onClick={() => seek(trace.find((row) => row.at > clock.get())?.at ?? 12)}
            >
              <SkipForward size={17} />
            </button>
          </div>
          <div className="timeline">
            <code>
              <b>{time(second)}</b>
            </code>
            <div className="scrub relative">
              <motion.span style={{ scaleX: progress }} />
              {[0, 3, 5].map((at) => (
                <i key={at} style={{ left: (at / 12) * 100 + "%" }} />
              ))}
              <motion.div style={{ x: offset }}>
                <i />
              </motion.div>
              <input
                ref={range}
                aria-label="Replay time"
                type="range"
                min={0}
                max={12}
                step={0.1}
                defaultValue={8}
                onChange={(e) => seek(e.target.valueAsNumber)}
              />
            </div>
            <code>00:12</code>
          </div>
          <div>
            <button
              aria-label="Playback speed"
              onClick={() => setSpeed(speed === 2 ? 1 : speed + 0.5)}
            >
              <code>{speed}×</code>
              <ChevronDown size={13} />
            </button>
            <button aria-label={muted ? "Unmute" : "Mute"} onClick={audio}>
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            {full}
          </div>
        </div>
      </div>
    </div>
  );
}
