import { cookies, headers } from "next/headers";
import { Homepage, homeMetadata } from "@/components/site/homepage";
import { hasDashboardHint } from "@/lib/site/url";

export const metadata = homeMetadata;

export default async function HomeAlias() {
  const dashboard = hasDashboardHint((await headers()).get("host"), (await cookies()).get("iv_signed_in")?.value);
  return <Homepage dashboard={dashboard} />;
}
