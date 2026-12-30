# Keeping the public demo in sync

Visual reference is infiniflop/infiniview at `6594e1f6a8e48119b4f6b585a648f18ee558d3b8` and the light boards in [Infiniview App](https://app.paper.design/file/01MB176F0Z1KY2K94AS9EZJ2YV/Pa1). The same revision supplies the default pull request policy.

| Local file under src/app/preview | Product reference |
| --- | --- |
| preview.css, page.tsx | app/globals.css, app/layout.tsx |
| workspace.tsx | components/shell/WorkspaceFrame.tsx, WorkspaceRail.tsx, WorkspaceNavLinks.tsx, components/CommandPalette.tsx, components/beta/BetaNotice.tsx and components/run/RunFeedbackMenu.tsx |
| review-views.tsx | components/ReviewList.tsx, ReviewRow.tsx, ReviewDetail.tsx and components/run/RunHandoff.tsx |
| screens.tsx | components/SecurityFindingsWorkspace.tsx, ScanHistoryPage.tsx, scan-history/ScanRunComparePanel.tsx and SettingsPage.tsx |
| settings.tsx | components/EnvironmentEditor.tsx and lib/operational-retention/policy.ts |
| simulation.tsx | components/new-scan/NewScanDialog.tsx and components/live-scan/LiveScan.tsx, LiveActivityRail.tsx and BrowserViewport.tsx |
| finding-detail.tsx, evidence.tsx | components/FindingDetail.tsx and components/findings/FindingDetailSections.tsx, FindingReplayViewer.tsx and FindingMeasurements.tsx |
| crypto-inventory.tsx | components/run/CryptographyInventorySection.tsx |
| reviews.ts | lib/tones.ts and components/findings/FindingsList.tsx |

Keep the calendar fixtures and local timer separate from the product backend. The rail includes site links and a reset action in place of signed-in account controls. Replay frames are drawn from the sample event timeline. Downloads are generated locally. Feedback ratings stay in memory. History compares visible findings against the last completed sample on the same branch or a selected sample. Missing findings are marked “not observed”. The settings editor discards variable values. Suppression follows a finding across scans of the same repository. Totals count open occurrences in completed reviews.

When the product changes, compare its files at a pinned commit, then check both widths with the production build. Check the served preview card after changing the rail or Reviews table.
