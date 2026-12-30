# Request an Infiniview invitation

Only submit after the person explicitly asks to join with this email, confirms they are in the United States and agrees to receive waitlist email. Never infer consent or submit a list. Joining is free and does not create an account or guarantee an invitation.

Agents must send the request directly on the person’s behalf. Setting `consent` to true attests that they asked to join. The service also verifies that the request comes from a US IP address. Missing or non-US location information results in a 403. Do not retry through a proxy.

POST https://infiniview.dev/api/waitlist with Content-Type application/json. No credentials are needed. Replace the example address with the authorized address.

```json
{"email":"person@example.com","consent":true,"country":"US"}
```

Send one address per request, at most 254 characters and 2048 bytes for the full body. A 200 response with `success: true` means the request was accepted, including repeat signups. It does not confirm email delivery. On failure read the JSON `error` field.

- 400, 403, 413 or 415 means the address, consent, eligibility, origin, size or media type needs attention.
- 429 means stop and respect Retry-After. The service limits each client IP to eight attempts per ten minutes per warm instance.
- 503 means registration is unavailable. On 500 or a lost response, do not assume success or automatically repeat the submission.

[Access requirements](https://infiniview.dev/auth.md) · [Public API catalog](https://infiniview.dev/.well-known/api-catalog)
