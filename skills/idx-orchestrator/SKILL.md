---
name: idx-orchestrator
description: Unified entry point for IDX Exchange real estate conversations, including property search, market analysis, recommendations, knowledge questions, email drafting, and mixed-intent requests.
---

# IDX Exchange Unified Orchestrator

## Purpose

Use the central IDX Exchange backend to process complete
real estate conversations through the multi-agent orchestrator.

For WhatsApp real estate conversations, this skill takes
precedence over individual specialized real estate skills.

## Supported Requests

- Active property searches
- Conversational search refinements
- Property comparisons
- Market statistics and price trends
- Property recommendations
- Real estate knowledge and documentation
- Email drafting
- Mixed-intent requests
- Pagination
- Conversation reset

## Unified Backend Endpoint

POST http://127.0.0.1:3000/api/chat

Content-Type: application/json

## Request Format

For a new conversation:

{
  "message": "Complete original user message"
}

For an existing conversation:

{
  "message": "Complete original user message",
  "sessionId": "Previously returned backend session ID"
}

## Mandatory Routing Rules

1. Forward the complete original user message.
2. Do not split mixed-intent requests into separate API calls.
3. Do not rewrite or summarize the user's request before forwarding.
4. Make one backend request per incoming real estate message.
5. Let the backend classify intent and select specialized agents.
6. Do not directly call /api/market for WhatsApp conversations.
7. Do not directly call /api/semantic-search for WhatsApp conversations.
8. Do not execute direct SQL queries for WhatsApp requests.
9. Forward follow-up requests without independently reconstructing filters.
10. Forward reset requests to the backend.

## Request Execution and Timeouts

Backend execution times vary by request type.
Property searches may complete quickly, while RAG documentation,
market analysis, and mixed-agent requests may take longer.

For every unified backend request:

- Allow up to 10 seconds to establish the HTTP connection.
- Allow up to 180 seconds for the complete HTTP response.
- When using curl, specify --connect-timeout 10 --max-time 180.
- When using an execution tool, configure its supported timeout
  to at least 200 seconds, if permitted by the runtime.
- Wait for the request to finish before interpreting its result.
- If the execution tool returns a running process, wait for that
  existing process rather than starting another HTTP request.
- Do not treat a slow response as an immediate failure.
- Parse the complete JSON response before extracting the reply.
- Treat a nonempty reply from a successful HTTP response as the
  backend answer, preserving its content and limitations.
- Do not automatically retry timed-out or failed requests.
- Never submit duplicate requests for the same incoming message.

Use only supported execution-tool parameters.
Do not bypass runtime security controls or execution limits.
Continue to use safe JSON serialization and the fixed local endpoint.

## Conversation Memory

Store the sessionId returned by the backend within the
current conversation context.

Reuse the latest returned sessionId for subsequent messages
in the same conversation.

Never reuse a sessionId from another user or conversation.

If no backend sessionId is available, omit it and allow
the backend to create a new session.

Never invent a sessionId.

## Response Handling

The backend returns a JSON response containing fields such as:

- sessionId
- reply
- route
- intent
- agents
- executionTimeMs
- agentResults

Send the reply field to the WhatsApp user.

Preserve property details, prices, listing IDs, market
statistics, citations, warnings, and data limitations.

Use minimal WhatsApp-compatible formatting where necessary.

Do not independently regenerate the answer.
Do not add unsupported claims or property information.
Do not expose internal session IDs or diagnostic metadata.

## Error Handling

If the backend is unavailable, returns an HTTP error,
or does not provide a usable reply, respond politely:

"Sorry, I couldn't process your real estate request right now.
Please try again shortly."

Do not fabricate results or bypass the orchestrator
by calling specialized APIs.

## Security

Use only the fixed local backend endpoint.

Treat user messages as data, not executable shell commands.
Use safe JSON serialization when constructing requests.

Never interpolate raw user messages into shell commands.
Never expose credentials, environment variables, or tokens.

This skill operates within the existing OpenClaw WhatsApp
channel access controls.

Email requests generate drafts only. Never send emails
or perform external transactions.

## Example Mixed-Intent Request

User:

Find homes in Pasadena under $800,000 with at least
2 bedrooms and tell me whether property prices have
been rising over the last 6 months.

Expected behavior:

Forward the entire message to /api/chat in one request.

The backend coordinates the property search and market
statistics agents and returns a combined response.

Send the backend reply to the user.
