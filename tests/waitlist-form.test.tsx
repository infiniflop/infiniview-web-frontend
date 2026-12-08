// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// the motion layer is not under test; keep GSAP out of jsdom
vi.mock("@/lib/site/gsap", () => ({
  gsap: { fromTo: vi.fn(() => ({ kill: vi.fn() })) },
  prefersReducedMotion: () => true,
}));

import { WaitlistForm } from "@/components/site/waitlist-form";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function submit(email: string) {
  fireEvent.change(screen.getByPlaceholderText("you@company.com"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: /get early access|joining/i }));
}

beforeEach(() => {
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => (cb(0), 0)) as typeof requestAnimationFrame;
});

describe("WaitlistForm (simulated /api/waitlist)", () => {
  it("starts idle with an empty live region", () => {
    render(<WaitlistForm id="t" />);
    expect(screen.getByRole("button", { name: /get early access/i })).toBeTruthy();
    expect(document.getElementById("t-msg")?.textContent).toBe("");
  });

  it("rejects an empty or malformed email without calling the API", () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    render(<WaitlistForm id="t" />);
    submit("");
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    submit("a@b..c");
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the loading state while the request is pending, then success", async () => {
    let resolve!: (r: Response) => void;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise((r) => (resolve = r)));
    render(<WaitlistForm id="t" />);
    submit("me@example.com");

    const button = await screen.findByRole("button", { name: /joining/i });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect((screen.getByPlaceholderText("you@company.com") as HTMLInputElement).readOnly).toBe(true);
    expect(document.querySelector("form")?.getAttribute("aria-busy")).toBe("true");

    // a second submit while loading is ignored
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/waitlist");
    expect(JSON.parse(String(init?.body))).toEqual({ email: "me@example.com" });

    resolve(json({ success: true }));
    expect(await screen.findByText("You’re on the list. We’ll be in touch.")).toBeTruthy();
  });

  it("treats already_registered as a distinct confirmation", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ success: true, message: "already_registered" }));
    render(<WaitlistForm />);
    submit("me@example.com");
    expect(await screen.findByText("You’re already on the list. We’ll be in touch.")).toBeTruthy();
  });

  it("still confirms when an ok response has an unreadable body", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("not json", { status: 200 }));
    render(<WaitlistForm />);
    submit("me@example.com");
    expect(await screen.findByText("You’re on the list. We’ll be in touch.")).toBeTruthy();
  });

  it.each([
    ["500 server_error", () => json({ success: false, error: "server_error" }, 500)],
    ["502 with an HTML body", () => new Response("<html>bad gateway</html>", { status: 502 })],
    ["400 with a different error code", () => json({ error: "invalid_json" }, 400)],
  ])("shows the generic error for %s and keeps the entered email", async (_name, make) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(make());
    render(<WaitlistForm id="t" />);
    submit("me@example.com");
    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy();
    expect((screen.getByPlaceholderText("you@company.com") as HTMLInputElement).value).toBe("me@example.com");
    expect(screen.getByRole("button", { name: /get early access/i })).toBeTruthy();
  });

  it("shows the generic error when the network request rejects", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    render(<WaitlistForm />);
    submit("me@example.com");
    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy();
  });

  it("shows the rate-limit message on 429", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ error: "rate_limited" }, 429));
    render(<WaitlistForm />);
    submit("me@example.com");
    expect(await screen.findByText("Too many attempts. Please try again in a few minutes.")).toBeTruthy();
  });

  it("maps a server-side invalid_email 400 to the invalid message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ error: "invalid_email" }, 400));
    render(<WaitlistForm />);
    submit("me@example.com");
    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
  });

  it("clears the error message when the visitor edits the field", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ error: "server_error" }, 500));
    render(<WaitlistForm />);
    submit("me@example.com");
    await screen.findByText("Something went wrong. Try again.");
    fireEvent.change(screen.getByPlaceholderText("you@company.com"), { target: { value: "me@example.co" } });
    await waitFor(() => expect(screen.queryByText("Something went wrong. Try again.")).toBeNull());
  });

  it("aborts a hung request after 10s and shows the error", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      vi.spyOn(globalThis, "fetch").mockImplementation(
        (_u, init) =>
          new Promise((_res, rej) => {
            init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
          }),
      );
      render(<WaitlistForm />);
      submit("me@example.com");
      expect(screen.getByRole("button", { name: /joining/i })).toBeTruthy();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(screen.getByText("Something went wrong. Try again.")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
