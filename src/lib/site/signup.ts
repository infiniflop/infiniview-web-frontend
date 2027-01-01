export async function readSignupAvailability() {
  // The metadata tests also set VERCEL_ENV to production. Only a deployed
  // public site should contact the live app.
  if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") return false;
  try {
    const response = await fetch("https://app.infiniview.dev/api/public/signup", {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
      redirect: "error",
    });
    return response.ok && (await response.json())?.openFreeSignup === true;
  } catch {
    return false;
  }
}
