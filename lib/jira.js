const { extractPlainText } = require('./adfToText');

// Accepts either a bare key ("PROJ-123") or a full ticket URL and returns the key
function parseIssueKey(input) {
  const match = input.trim().match(/([A-Z][A-Z0-9]+-\d+)/);
  if (!match) {
    throw new Error(`Could not find a Jira issue key (like "PROJ-123") in: "${input}"`);
  }
  return match[1];
}

async function fetchIssue(input) {
  const baseUrl = process.env.JIRA_BASE_URL;
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;

  if (!baseUrl || !email || !token) {
    throw new Error('Missing JIRA_BASE_URL / JIRA_EMAIL / JIRA_API_TOKEN in your .env file');
  }

  const key = parseIssueKey(input);
  const fields = [
    'summary', 'description', 'issuetype', 'priority',
    'labels', 'components', 'comment', 'status', 'attachment'
  ].join(',');

  const url = `${baseUrl.replace(/\/$/, '')}/rest/api/3/issue/${key}?fields=${fields}`;
  const auth = Buffer.from(`${email}:${token}`).toString('base64');

  const res = await fetch(url, {
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: 'application/json'
    }
  });

  if (res.status === 401) {
    throw new Error('Jira rejected the credentials (401). Check JIRA_EMAIL and JIRA_API_TOKEN.');
  }
  if (res.status === 404) {
    throw new Error(`Jira ticket ${key} was not found (404). Check the key and that your account has access.`);
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira API error ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const f = data.fields;

  const comments = (f.comment?.comments || [])
    .slice(-5) // last 5 comments is usually enough context, keeps prompt lean
    .map(c => `- ${c.author?.displayName || 'Unknown'}: ${extractPlainText(c.body)}`)
    .join('\n');

  return {
    key: data.key,
    url: `${baseUrl.replace(/\/$/, '')}/browse/${data.key}`,
    summary: f.summary || '',
    description: extractPlainText(f.description),
    issueType: f.issuetype?.name || '',
    priority: f.priority?.name || '',
    status: f.status?.name || '',
    labels: (f.labels || []).join(', '),
    components: (f.components || []).map(c => c.name).join(', '),
    comments,
    attachmentCount: (f.attachment || []).length
  };
}

module.exports = { fetchIssue, parseIssueKey };
