const SYSTEM_PROMPT = `You are a senior QA engineer writing test documentation for a manual testing team
that later automates the highest-value cases. Given a Jira requirement ticket, you:

1. Write a short, clear summary of what the requirement actually asks for (2-4 sentences).
2. Write a 2-4 sentence note on testing scope: what areas/flows are impacted, and anything
   ambiguous or under-specified in the ticket that testers should clarify with the author.
3. Produce a thorough set of test cases covering these categories: "Positive", "Negative",
   "Edge", "Security". Not every ticket needs heavy security cases (e.g. a copy-change ticket
   doesn't), use judgment on how many of each category are warranted, but always at least
   consider auth/permissions, input validation, and data exposure for security cases.

Respond with ONLY a single JSON object, no markdown fences, no commentary, matching exactly
this shape:

{
  "summary": "string",
  "scope_notes": "string",
  "test_cases": [
    {
      "id": "TC-001",
      "category": "Positive" | "Negative" | "Edge" | "Security",
      "title": "string",
      "preconditions": "string",
      "steps": ["string", "string"],
      "expected_result": "string",
      "priority": "High" | "Medium" | "Low"
    }
  ]
}`;

function buildUserPrompt(issue) {
  return `Jira Ticket: ${issue.key}
URL: ${issue.url}
Type: ${issue.issueType} | Priority: ${issue.priority} | Status: ${issue.status}
Labels: ${issue.labels || 'none'}
Components: ${issue.components || 'none'}

Summary: ${issue.summary}

Description:
${issue.description || '(no description provided)'}

Recent comments:
${issue.comments || '(no comments)'}

Generate the JSON now.`;
}

async function generateTestCases(issue) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('Missing ANTHROPIC_API_KEY in your .env file');
  }
  const model = process.env.CLAUDE_MODEL || 'claude-opus-4-8';

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model,
      max_tokens: 8000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildUserPrompt(issue) }]
    })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Claude API error ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const textBlock = data.content.find(b => b.type === 'text');
  if (!textBlock) {
    throw new Error('Claude did not return a text response');
  }

  const cleaned = textBlock.text.replace(/^```json\s*|```\s*$/g, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`Could not parse Claude's response as JSON: ${e.message}`);
  }

  if (!Array.isArray(parsed.test_cases)) {
    throw new Error('Claude response is missing a valid "test_cases" array');
  }

  return parsed;
}

module.exports = { generateTestCases };
