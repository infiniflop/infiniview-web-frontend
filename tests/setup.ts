import { afterEach } from "vitest";

// component tests opt in to jsdom with a `@vitest-environment jsdom` docblock
afterEach(async () => {
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
  }
});
