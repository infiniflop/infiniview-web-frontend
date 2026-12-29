export const repository = "examples/calendar";
export const severities = ["High", "Medium", "Low"] as const;
export const categories = ["Security", "Code review", "Interaction testing"] as const;

export type Finding = {
  id: string;
  title: string;
  severity: typeof severities[number];
  category: typeof categories[number];
  source: string;
  file: string;
  impact: string;
  evidence: string[];
  steps: string[];
  code: string;
  fix: string;
};

export type Review = {
  id: string;
  name: string;
  branch: string;
  date: string;
  status: "Completed" | "Stopped" | "Running";
  stage?: number;
  archived?: boolean;
  paths?: string[];
  started?: number;
  summary: string;
  findings: Finding[];
};

export function reviewHref(review: Review, history = false) {
  return `/preview?review=${review.id}${review.status === "Running" ? "&live=1" : ""}${history ? "&view=history" : ""}`;
}

export const reviews: Review[] = [
  {
    id: "reschedule",
    name: "Reschedule Design sync",
    branch: "feat/drag-to-move",
    date: "Sep 16",
    status: "Completed",
    summary: "Dragging a meeting to Wednesday saves the new time, but the week view keeps the original event until the next refresh.",
    findings: [
      {
        id: "duplicate",
        title: "Moving a meeting leaves a duplicate on the calendar",
        severity: "Medium",
        category: "Interaction testing",
        source: "Browser test",
        file: "src/calendar/WeekView.tsx:84",
        impact: "The old time still looks booked on Tuesday. Anyone checking availability before refreshing the calendar could miss an open slot.",
        evidence: [
          "PATCH /events/42",
          "start: 2026-09-16T10:00:00Z",
          "Response 200 OK",
          "Design sync · Tue Sep 15, 10:00 UTC",
          "Design sync · Wed Sep 16, 10:00 UTC",
          "Event 42 appears twice",
        ],
        steps: [
          "Open the week of September 14 in the calendar.",
          "Drag Design sync from Tuesday to Wednesday at 10 AM UTC.",
          "Check both days before refreshing. The same event appears in both slots.",
        ],
        code: "const moved = await updateEvent(id, start);\nsetEvents(events => [...events, moved]);",
        fix: "Replace the original calendar entry by ID when the move succeeds. Repeat the drag and check that Design sync appears only on Wednesday, including after a refresh.",
      },
      {
        id: "failed-move",
        title: "A failed move clears the selected meeting",
        severity: "Low",
        category: "Code review",
        source: "Code review",
        file: "src/calendar/useMoveEvent.ts:37",
        impact: "If a save fails, the editor closes and the proposed time is lost. The organizer has to start the move again.",
        evidence: ["The cleanup block clears the selection after every save attempt.", "The error handler only sets a message."],
        steps: ["Follow the rejected save through the error handler.", "Check when the editor clears its selection."],
        code: "try { await save(move); }\ncatch { setError('Move failed'); }\nfinally { clearSelection(); }",
        fix: "Clear the selection only after a successful save. Keep the proposed time in the editor so the organizer can retry.",
      },
    ],
  },
  {
    id: "sharing",
    name: "Security testing for shared calendars",
    branch: "feat/share-calendar",
    date: "Sep 15",
    status: "Completed",
    summary: "The shared calendar hides private meeting notes in the browser but includes them in the event data.",
    findings: [{
      id: "notes",
      title: "Shared events include private notes",
      severity: "High",
      category: "Security",
      source: "Permissions test",
      file: "src/calendar/sharedEvent.ts:22",
      impact: "People with view access can receive notes meant for the organizer.",
      evidence: ["GET /events/42", "Viewer · Response 200 OK", "Fields: id, title, start, notes", "Policy: notes visible to organizer only", "Organizer · Response 200 OK", "Private notes present as intended"],
      steps: ["Compare the shared event type with the fields used by the calendar."],
      code: "return { ...event, guests: undefined };",
      fix: "Build the shared event from an explicit list of public fields. Add a test that checks the serialized response excludes private notes.",
    }],
  },
  {
    id: "availability",
    name: "Stress testing for availability searches",
    branch: "perf/free-busy",
    date: "Sep 14",
    status: "Completed",
    summary: "Overlapping searches for the same date range each start a separate calendar read.",
    findings: [{
      id: "reads",
      title: "Concurrent searches repeat the same calendar read",
      severity: "Medium",
      category: "Interaction testing",
      source: "Stress testing",
      file: "src/api/availability.ts:61",
      impact: "When several people look for a meeting time together, duplicate work can delay the availability results.",
      evidence: ["GET /availability · same viewer and week", "Stage · parallel requests · p95", "Baseline · 1 · 80 ms", "Load · 20 · 2,400 ms", "Recovery · 1 · 85 ms", "Each search starts a read before the first one finishes."],
      steps: ["Open the same week in two tabs.", "Start both availability searches together and compare the read log."],
      code: "const slots = await loadWeek(calendar, week);",
      fix: "Share pending reads for the same viewer, calendar and week. Clear each pending entry when the read settles.",
    }],
  },
  {
    id: "signing",
    name: "Post-quantum readiness for signed invitations",
    branch: "chore/invite-signing",
    date: "Sep 11",
    status: "Completed",
    summary: "The cryptography inventory identifies a fixed signature format in exported invitations.",
    findings: [{
      id: "format",
      title: "Invitation records omit the signature version",
      severity: "Low",
      category: "Code review",
      source: "Cryptography inventory",
      file: "src/invites/export.ts:49",
      impact: "A future change to the signing format would leave older invitations without a reliable way to identify their format.",
      evidence: ["src/invites/sign.ts:18 · ECDSA P-256", "src/invites/verify.ts:29 · ECDSA P-256", "Stored fields: eventId, signature", "No format version is stored with the signature."],
      steps: ["Compare the invitation export format with the version fields used by the importer."],
      code: "return { eventId, signature };",
      fix: "Store a format version alongside each signature and cover existing invitations with compatibility tests.",
    }],
  },
  {
    id: "recurrence",
    name: "Edit recurring events",
    branch: "feat/repeat-rules",
    date: "Sep 10",
    status: "Completed",
    summary: "The weekly series kept its original schedule when a single occurrence changed.",
    findings: [],
  },
  {
    id: "timezone",
    name: "Show local time in reminders",
    branch: "fix/reminder-timezone",
    date: "Sep 9",
    status: "Stopped",
    summary: "The scan stopped during setup. No checks ran.",
    findings: [],
  },
];
