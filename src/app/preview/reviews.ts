export const repository = "examples/calendar";
export const severities = ["Critical", "High", "Medium", "Low"] as const;
export const categories = ["Security", "Code review", "Interaction testing"] as const;

export type Finding = {
  id: string;
  title: string;
  severity: typeof severities[number];
  category: typeof categories[number];
  source: string;
  file: string;
  rule: string;
  confidence?: number;
  firstSeen: string;
  table?: string[][];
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
  status: "Completed" | "Stopped" | "Running" | "Failed";
  rating?: string;
  stage?: number;
  manual?: boolean;
  archived?: boolean;
  paths?: string[];
  started?: number;
  summary: string;
  findings: Finding[];
};

export function reviewHref(review: Review, history = false) {
  return `/preview?review=${review.id}${review.status === "Running" ? "&live=1" : ""}${history ? "&view=history" : ""}`;
}

export function openFindings(review: Review, suppressed: string[]) {
  return review.findings.filter(f => !suppressed.includes(f.id));
}

export function bySeverity(a: Finding, b: Finding) {
  return severities.indexOf(a.severity) - severities.indexOf(b.severity);
}

export function findingsBySeverity(items: Review[]) {
  return items.flatMap(review => review.findings.map(item => ({ item, review })))
    .sort((a, b) => bySeverity(a.item, b.item));
}

// Browser interaction evidence doesn't establish exploitability.
export function hasVerifiedProof(finding: Finding) {
  return finding.category === "Security" || finding.source === "Stress testing";
}

export function agentLabel(finding: Finding) {
  if (finding.id === "organizer") return "Code review → Security";
  if (finding.id === "moves" || finding.id === "reads") return "Code review → Stress";
  if (finding.source === "Browser test") return "Browser QA";
  return finding.source;
}

export function verificationLabel(finding: Finding, pending = false) {
  if (finding.source === "Browser test") return "Reproduced";
  if (!hasVerifiedProof(finding)) return "Not runtime-tested";
  return pending ? "Testing" : "Reproduced";
}

export const reviews: Review[] = [
  {
    id: "reschedule",
    name: "Let people drag meetings to a new time",
    branch: "feat/drag-to-move",
    date: "Sep 16",
    status: "Completed",
    summary: "Code review flagged a missing organizer check. Security confirmed a viewer could move the meeting. The browser showed two copies, and concurrent submissions created two move records.",
    findings: [
      {
        id: "duplicate", rule: "calendar/duplicate-event", firstSeen: "Sep 16, 2026",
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
          "Design sync on Tue Sep 15, 10:00 UTC",
          "Design sync on Wed Sep 16, 10:00 UTC",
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
        id: "organizer", rule: "calendar/organizer", firstSeen: "Sep 16, 2026",
        title: "Viewers can move other people’s meetings",
        severity: "High", category: "Security", source: "Permissions test",
        file: "src/api/events.ts:52",
        impact: "A calendar viewer can change the time for everyone invited to a meeting.",
        evidence: ["PATCH /events/42", "Role: viewer", "Content-Type: application/json", '{"start":"2026-09-16T10:00:00Z"}', "Response 200 OK", '{"id":42,"start":"2026-09-16T10:00:00Z"}', "Expected: 403 Forbidden"],
        steps: ["Code review flagged the missing organizer check on event updates.", "The viewer permission test recorded a successful save.", "The organizer’s calendar showed the changed time."],
        code: "await saveEventTime(event, start);",
        fix: "Require organizer permission before saving a move. Test that a viewer cannot write and that an organizer can still reschedule.",
      },
      {
        id: "moves", rule: "stress/duplicate-submission", confidence: 90, firstSeen: "Sep 16, 2026",
        title: "One move can create two reschedule records",
        severity: "High", category: "Interaction testing", source: "Stress testing",
        file: "src/api/moves.ts:31",
        impact: "A single reschedule can send two updates to every guest.",
        evidence: ["POST /events/42/moves", "The same move produced two distinct records."],
        table: [["Submission", "Parallel requests", "Records"], ["Expected", "6", "1"], ["Observed", "6", "2"]],
        steps: ["Code review flagged a gap between checking and saving a move.", "The stress test submitted the same move concurrently.", "The calendar returned two distinct move IDs."],
        code: "await moves.insert({ eventId, start, requestId });",
        fix: "Enforce a unique request ID in the write transaction. Return the existing move when the same request arrives again.",
      },
      {
        id: "failed-move", rule: "calendar/selection", firstSeen: "Sep 16, 2026",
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
    name: "Share a calendar by link",
    branch: "feat/share-calendar",
    date: "Sep 15",
    status: "Completed",
    summary: "Revoked links still expose the calendar, and the shared event data includes private meeting notes.",
    findings: [{
      id: "revoked", rule: "sharing/revocation", firstSeen: "Sep 15, 2026",
      title: "Revoked links still show the full calendar",
      severity: "Critical", category: "Security", source: "Permissions test",
      file: "src/calendar/share.ts:28",
      impact: "People who lost access can still see every event in a private calendar.",
      evidence: ["GET /shared/calendar", "Access: revoked", "Response 200 OK", "Calendar events returned", "Expected: 403 Forbidden"],
      steps: ["The sharing policy marked the link as revoked.", "The permissions test still received the calendar."],
      code: "return calendarSnapshot;",
      fix: "Check the current sharing policy before returning a calendar. Invalidate cached shares when access changes.",
    }, {
      id: "notes", rule: "sharing/private-fields", firstSeen: "Sep 15, 2026",
      title: "Shared events include private notes",
      severity: "High",
      category: "Security",
      source: "Permissions test",
      file: "src/calendar/sharedEvent.ts:22",
      impact: "People with view access can receive notes meant for the organizer.",
      evidence: ["GET /events/42", "Role: viewer", "Response 200 OK", "Fields: id, title, start, notes", "Expected: notes visible to organizer only"],
      steps: ["Compare the shared event type with the fields used by the calendar."],
      code: "return { ...event, guests: undefined };",
      fix: "Build the shared event from an explicit list of public fields. Add a test that checks the serialized response excludes private notes.",
    }],
  },
  {
    id: "availability",
    name: "Load availability in parallel",
    branch: "perf/free-busy",
    date: "Sep 14",
    status: "Completed",
    summary: "Overlapping searches start separate reads, and a cancelled search keeps running.",
    findings: [{
      id: "reads", rule: "stress/latency", firstSeen: "Sep 14, 2026",
      title: "Overlapping availability searches load the same week twice",
      severity: "Medium",
      category: "Interaction testing",
      source: "Stress testing",
      file: "src/api/availability.ts:61",
      impact: "When several people look for a meeting time together, duplicate work can delay the availability results.",
      confidence: 70,
      evidence: ["GET /availability", "Each search starts a read before the first one finishes."],
      table: [["Stage", "Parallel requests", "p95"], ["Baseline", "1", "80 ms"], ["Load", "20", "2,400 ms"], ["Recovery", "1", "85 ms"]],
      steps: ["Open the same week in two tabs.", "Start both availability searches together and compare the read log."],
      code: "const slots = await loadWeek(calendar, week);",
      fix: "Share pending reads for the same viewer, calendar and week. Clear each pending entry when the read settles.",
    }, {
      id: "cancel", rule: "availability/cancellation", firstSeen: "Sep 14, 2026",
      title: "A cancelled search keeps reading calendars",
      severity: "Low", category: "Code review", source: "Code review",
      file: "src/api/search.ts:17",
      impact: "Switching weeks leaves the previous search running in the background.",
      evidence: ["The search accepts a cancellation signal but drops it when loading calendars."],
      steps: ["The date picker cancels the old request.", "The calendar query receives no cancellation signal."],
      code: "return findSlots(week);",
      fix: "Forward the cancellation signal to the query and stop outstanding reads when the selected week changes.",
    }],
  },
  {
    id: "signing",
    name: "Sign calendar invitations",
    branch: "chore/invite-signing",
    date: "Sep 11",
    status: "Completed",
    summary: "The post-quantum inventory found an unversioned signature and a verifier tied to one format.",
    findings: [{
      id: "format", rule: "invites/signature-format", firstSeen: "Sep 11, 2026",
      title: "Exported invitations omit the signature format version",
      severity: "Low",
      category: "Code review",
      source: "Cryptography inventory",
      file: "src/invites/export.ts:49",
      impact: "A future change to the signing format would leave older invitations without a reliable way to identify their format.",
      evidence: ["src/invites/sign.ts:18 uses ECDSA P-256", "src/invites/verify.ts:29 uses ECDSA P-256", "Stored fields: eventId, signature", "No format version is stored with the signature."],
      steps: ["Compare the invitation export format with the version fields used by the importer."],
      code: "return { eventId, signature };",
      fix: "Store a format version alongside each signature and cover existing invitations with compatibility tests.",
    }, {
      id: "verify", rule: "invites/verifier", firstSeen: "Sep 11, 2026",
      title: "Invitation readers accept only one signature format",
      severity: "Medium", category: "Code review", source: "Cryptography inventory",
      file: "src/invites/verify.ts:29",
      impact: "A signing format change would prevent older readers from opening new invitations.",
      evidence: ["The reader selects ECDSA P-256 for every invitation."],
      steps: ["The importer reads a signed invitation.", "The verifier selects a fixed algorithm."],
      code: "return verifyInvitation(payload, signature);",
      fix: "Support a versioned list of approved formats in readers before updating the signer. Test existing invitations during migration.",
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
    status: "Failed",
    manual: true,
    summary: "The calendar app did not start during setup.",
    findings: [],
  },
];
