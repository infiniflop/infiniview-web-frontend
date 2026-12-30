const sites = [
  ["src/invites/sign.ts:18", "Sign invitation"],
  ["src/invites/verify.ts:29", "Verify invitation"],
];
const cbom = JSON.stringify({
  bomFormat: "CycloneDX", specVersion: "1.7", version: 1,
  components: [{
    type: "cryptographic-asset", name: "ECDSA P-256",
    cryptoProperties: { assetType: "algorithm", algorithmProperties: { primitive: "signature" } },
    properties: [
      ...sites.map(([value]) => ({ name: "infiniview:source", value })),
      { name: "infiniview:migration-target", value: "ML-DSA" },
    ],
  }],
}, null, 2);

export function CryptoInventory() {
  return <section className="crypto">
    <h2>Cryptography inventory</h2>
    <p className="lead">Check that invitation readers support ML-DSA before changing the signer. Keep existing invitations readable during the transition.</p>
    <table>
      <thead><tr><th>Algorithm</th><th>Used in</th><th>Suggested replacement</th></tr></thead>
      <tbody>{sites.map(([path, label]) => <tr key={path}>
        <td>ECDSA P-256</td><td>{label}<code>{path}</code></td><td>ML-DSA</td>
      </tr>)}</tbody>
    </table>
    <details>
      <summary>Preview CycloneDX 1.7 CBOM</summary>
      <pre><code>{cbom}</code></pre>
      <a className="button" download="calendar.cdx.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(cbom)}`}>Download JSON</a>
    </details>
  </section>;
}
