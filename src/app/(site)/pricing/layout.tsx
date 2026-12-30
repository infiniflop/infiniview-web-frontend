import { Footer } from "@/components/skylight/site-links";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Footer pricing />
    </>
  );
}
