// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FindingsView } from "@/components/preview/views/findings-view";
import type { MockFinding } from "@/components/preview/mock-data";

// Existing mock data is read-only input here; no network is involved.
import * as mock from "@/components/preview/mock-data";

const findings: MockFinding[] = Object.values(mock).flatMap((v) =>
  Array.isArray(v) && v.length > 0 && typeof v[0] === "object" && v[0] !== null && "severity" in v[0] && "title" in v[0]
    ? (v as MockFinding[])
    : [],
);

describe("FindingsView empty states", () => {
  it("has mock findings to work with", () => {
    expect(findings.length).toBeGreaterThan(0);
  });

  it("renders the empty state and a 0-of-N count when a search matches nothing", () => {
    render(<FindingsView findings={findings} />);
    expect(screen.queryByText("No findings match the current filters")).toBeNull();
    fireEvent.change(screen.getByLabelText("Search findings"), { target: { value: "zzzz-no-such-finding-zzzz" } });
    expect(screen.getByText("No findings match the current filters")).toBeTruthy();
    expect(screen.getByText(/Showing\s*0\s*of\s*\d+\s*findings/)).toBeTruthy();
  });

  it("renders the empty state when given no findings at all", () => {
    render(<FindingsView findings={[]} />);
    expect(screen.getByText("No findings match the current filters")).toBeTruthy();
    expect(screen.getByText(/Showing\s*0\s*of\s*0\s*findings/)).toBeTruthy();
  });
});
