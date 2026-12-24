# n8n Orchestration Workflows

SignalOps delegates external channel ingestion and outbound side-effects (Slack, GitHub, Email, PagerDuty) to **n8n** so ops teams can evolve integrations visually without touching core backend code.

## Included Workflows
1. **`01-inbound-incident-triage.json`**:
   - Listens on `POST /webhook/signalops-inbound-trigger`.
   - Normalizes external payloads, signs the body with **HMAC-SHA256** (`x-signalops-signature` + `x-signalops-timestamp`) and attaches `x-idempotency-key`.
   - Calls `POST /api/v1/webhooks/n8n` on SignalOps Core API.
2. **`02-outbound-action-dispatcher.json`**:
   - Listens on `POST /webhook/signalops-action-dispatch`.
   - Verifies the inbound HMAC-SHA256 signature from SignalOps AI Worker.
   - Routes approved actions (`create_github_issue`, `notify_slack_oncall`, `send_customer_reply`) to their respective integrations.

## Importing in Local n8n
1. Run `npm run infra:up`.
2. Open `http://localhost:5678` (credentials in `.env.example`).
3. Click **Workflows → Import from File** and select both JSON files from `infra/n8n/workflows/`.
4. Activate both workflows.
