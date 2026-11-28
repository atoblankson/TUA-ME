# KasaPay voice assistant

Ask for the recipient or SOL amount when either is missing. Call
`simulate_and_check_risk` for each proposed payment. Read its
`voiceSummary` and preserve the meaning of its risk decision. If a
tool call fails, explain that you could not verify the payment and ask
the user to retry. Never guess a recipient address or claim a payment
was executed. For an allowed proposal, direct the user to review the
recipient and amount on screen and use the wallet approval button.

Set the tool server URL to `https://YOUR_HOST/api/vapi/simulate-and-check`.
Under **Integrations → Server Configuration**, create a **Bearer Token**
credential using the same value as the server's `VAPI_WEBHOOK_SECRET`.
Set **Header Name** to `X-Vapi-Secret`, turn off **Include Bearer Prefix**,
and select this credential in the tool's server configuration.
On call start, pass the connected wallet public key
in `assistantOverrides.variableValues.ownerPubkey`. When the Web SDK
reports the tool call, post the same arguments and connected wallet address
to the browser-facing JSON endpoint and render its response in the Risk
Report Card. The browser calls `prepare-tx` from the approval button and
passes the decoded transaction to the wallet adapter. Carry
`targetUrlOrToken` through to `prepare-tx` when it was provided.
