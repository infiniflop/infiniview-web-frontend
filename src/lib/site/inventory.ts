export const groups = [
  {
    target: "ML-KEM",
    purpose: "Key establishment",
    standard: 203,
    primitive: "key-agree",
    sources: [
      { name: "X25519", location: "transport/handshake.go:114", calls: 4 },
      { name: "ECDH P-256", location: "client/session.go:68", calls: 3 },
    ],
  },
  {
    target: "ML-DSA",
    purpose: "Digital signatures",
    standard: 204,
    primitive: "signature",
    sources: [
      { name: "Ed25519", location: "release/manifest.go:52", calls: 4 },
      { name: "ECDSA P-256", location: "signing/artifact.go:91", calls: 3 },
    ],
  },
];
export function buildInventory() {
  return JSON.stringify(
    {
      bomFormat: "CycloneDX",
      specVersion: "1.7",
      version: 1,
      components: groups.flatMap((group) =>
        group.sources.map((source) => ({
          type: "cryptographic-asset",
          name: source.name,
          cryptoProperties: {
            assetType: "algorithm",
            algorithmProperties: { primitive: group.primitive },
          },
          properties: [
            { name: "infiniview:call-sites", value: String(source.calls) },
            { name: "infiniview:source", value: source.location },
            { name: "infiniview:migration-target", value: group.target },
          ],
        })),
      ),
    },
    null,
    2,
  );
}
