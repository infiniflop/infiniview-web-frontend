export const review = {
  repo: "caliber-pay/checkout-api",
  number: 184,
  title: "Add refunds to the billing page",
  branch: "feature/refunds",
  findingId: "duplicate-refunds",
  finding: "Duplicate refunds on retry",
  file: "services/refund/handler.ts",
  line: 42,
  charge: "ch_42",
  amount: 42,
  entries: ["rf_801", "rf_802", "rf_803", "rf_804", "rf_805"],
} as const;
export const views = ["Evidence", "Impact", "Remediation"] as const;
export type View = (typeof views)[number];
export function detailUrl(view: View) {
  return "/preview?finding=" + review.findingId + "&view=" + view.toLowerCase();
}
export function dollars(value: number) {
  return "$" + value.toFixed(2);
}
