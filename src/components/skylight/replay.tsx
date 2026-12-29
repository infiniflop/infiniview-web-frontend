"use client";
import { useEffect, useRef, useState, type Ref } from "react";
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
import { useCompact } from "./interaction";
import { FullscreenButton, ReplayViewer } from "./replay-viewer";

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

function Calendar({ second, playing, ref }: { second: number; playing: boolean; ref: Ref<HTMLDivElement> }) {
  const moved = second >= 3;
  return (
    <div className="calendar" ref={ref}>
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
          <div className="moving-slot" data-moved={moved} data-playing={playing}>
            <div className="appointment sync">
              <b>Design sync</b>10 – 11 AM
            </div>
          </div>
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

export function Replay({ sample = false }: { sample?: boolean }) {
  const clock = useMotionValue(0);
  const progress = useTransform(clock, [0, 12], [0, 1]);
  const offset = useTransform(clock, [0, 12], ["0%", "100%"]);
  const [second, setSecond] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [leadIn, setLeadIn] = useState(false);
  const [chosenSpeed, setSpeed] = useState<number | null>(null);
  const speed = chosenSpeed ?? (leadIn && second < 8 ? 2 : 1);
  const [tab, setTab] = useState(0);
  const compact = useCompact(820);
  const [muted, setMuted] = useState(true);
  // The fallback dialog remounts the calendar on both entry and exit.
  const [calendar, setCalendar] = useState<HTMLDivElement | null>(null);
  const range = useRef<HTMLInputElement>(null);
  const sound = useRef<AudioContext | null>(null);
  const automatic = useRef(true);

  useMotionValueEvent(clock, "change", (value) => {
    const tenth = Math.floor(value * 10) / 10;
    if (range.current && range.current.valueAsNumber !== tenth) {
      range.current.value = String(tenth);
    }
    const next = Math.floor(value);
    if (next === second) return;
    setSecond(next);
    const ctx = sound.current;
    if (clock.isAnimating() && !muted && ctx && trace.some((row) => row.at === next)) {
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
    if (!calendar) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let started = false;
    let firstObservation = true;
    let visible = false;
    function sync() {
      if (!automatic.current) return;
      const enabled = visible && !document.hidden && !reduced.matches;
      if (reduced.matches) {
        started = true;
        setLeadIn(false);
        clock.jump(8);
      } else if (enabled && !started) {
        // Open just before the drag. Only the first automatic pass skips ahead.
        started = true;
        if (!clock.get()) {
          // Count hydration time only on a direct load with the player already
          // visible. A later scroll or client navigation gets the full drag.
          const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
          const loaded = navigation?.loadEventEnd;
          const elapsed = firstObservation && loaded && new URL(navigation.name).pathname === location.pathname
            ? (performance.now() - loaded) / 1000
            : 0;
          clock.jump(Math.min(7.5, 2.6 + 2 * elapsed));
          setLeadIn(true);
        }
      }
      if (!enabled) setResetting(false);
      setPlaying(enabled);
    }
    // On phones the event log stacks below the calendar. It can be below
    // the fold even when the meeting itself is already in view.
    const target = compact ? calendar : calendar.closest(".replay-frame")!;
    const threshold = 0.6;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= threshold;
      sync();
      firstObservation = false;
    }, { threshold });
    observer.observe(target);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [calendar, clock, compact]);

  const ended = second === 12;
  useEffect(() => {
    if (!playing) return;
    if (ended) {
      // Wind the playhead and the moved event back together after the hold.
      const rewind = window.setTimeout(() => setResetting(true), 1400);
      const restart = window.setTimeout(() => {
        setLeadIn(false);
        clock.jump(0);
        setResetting(false);
      }, 1760);
      return () => {
        clearTimeout(rewind);
        clearTimeout(restart);
      };
    }
    const run = animate(clock, 12, {
      duration: (12 - clock.get()) / speed,
      ease: "linear",
      onComplete: () => {
        if (!automatic.current) setPlaying(false);
      },
    });
    return () => run.stop();
  }, [clock, ended, playing, speed]);
  useEffect(() => () => {
    const context = sound.current;
    sound.current = null;
    void context?.close();
  }, []);
  function seek(at: number) {
    automatic.current = false;
    setLeadIn(false);
    setResetting(false);
    setPlaying(false);
    clock.jump(at);
  }
  function play() {
    automatic.current = false;
    setLeadIn(false);
    setResetting(false);
    if (!playing && clock.get() >= 12) clock.jump(0);
    setPlaying(!playing);
  }
  async function audio() {
    setMuted(!muted);
    if (!muted) return;
    let context = sound.current;
    try {
      if (!context) {
        // Opening a cold device synchronously can stall the first click. Start
        // silent where supported, then connect to the browser's default output.
        const silent = { latencyHint: "interactive", sinkId: { type: "none" } } as const;
        context = new AudioContext("setSinkId" in AudioContext.prototype ? silent : undefined);
        sound.current = context;
        if ("setSinkId" in context && typeof context.setSinkId === "function") {
          await context.setSinkId("");
        }
      }
      await context.resume();
    } catch {
      if (sound.current !== context) return;
      sound.current = null;
      void context?.close();
      setMuted(true);
    }
  }
  const failed = second >= 8;
  const rows = filters[tab].rows;
  const selected = rows.findLast((row) => row.at <= second);
  const transport = (
    <div className="transport">
      <div>
        <button
          aria-label="Previous event"
          onClick={() => seek(rows.findLast((row) => row.at < clock.get())?.at ?? 0)}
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
          onClick={() => seek(rows.find((row) => row.at > clock.get())?.at ?? 12)}
        >
          <SkipForward size={17} />
        </button>
      </div>
      <div className="timeline" data-failed={failed}>
        <code>
          <b>{time(second)}</b>
        </code>
        <div className="scrub relative">
          <motion.span style={{ scaleX: progress }} />
          {rows.map(({ at }) => (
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
            defaultValue={clock.get()}
            onPointerDown={() => seek(clock.get())}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
        </div>
        <code>00:12</code>
      </div>
      <div>
        <button
          className="speed"
          aria-label="Playback speed"
          onClick={() => setSpeed(speed === 2 ? 1 : speed + 0.5)}
        >
          <code>{speed}×</code>
          <ChevronDown size={13} />
        </button>
        <button aria-label={muted ? "Unmute" : "Mute"} onClick={audio}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <FullscreenButton />
      </div>
    </div>
  );
  return (
    <ReplayViewer compact={compact}>
      <div className="screen" data-resetting={playing && resetting}>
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
              Isolated sandbox
            </span>
            <span>Sample run</span>
          </span>
        </div>
        <div className="playback flex">
          <Calendar ref={setCalendar} second={second} playing={playing} />
          {compact && transport}
          <div className="inspector" data-failed={failed}>
            <strong className="flex items-center gap-[7px]">
              {failed ? <CircleAlert size={16} /> : <CalendarDays size={16} />}
              {failed ? "Bug reproduced" : "Running check"}
            </strong>
            <h2>{failed ? "Meeting appears twice" : "Reschedule a meeting"}</h2>
            <a href="#findings">
              {sample ? "View finding" : "Sample findings"} <ArrowUpRight size={14} />
            </a>
            <p>
              {failed
                ? "Moving Design sync to Wednesday leaves the original meeting on Tuesday."
                : "Move Design sync to Wednesday and check that only one meeting remains."}
            </p>
            <div className="filters flex" role="group" aria-label="Event filters">
              {filters.map(({ name, Icon }, i) => (
                <button
                  key={name}
                  data-label={name}
                  aria-pressed={i === tab}
                  onClick={() => setTab(i)}
                >
                  <Icon size={15} />
                  <span>{name}</span>
                </button>
              ))}
            </div>
            <div className="events" key={tab}>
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
                      <code>{second >= at ? status : null}</code>
                    </>
                  ) : (
                    at === 8 && !failed ? "Check for duplicates" : label
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        {!compact && transport}
      </div>
    </ReplayViewer>
  );
}
