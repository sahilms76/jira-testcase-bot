const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', 'requirement.txt');

function stripComments(raw) {
  return raw
    .split('\n')
    .filter(line => !line.trim().startsWith('#'))
    .join('\n');
}

function parseField(content, label) {
  const re = new RegExp(`^${label}\\s*:\\s*(.*)$`, 'im');
  const match = content.match(re);
  return match ? match[1].trim() : '';
}

// Reads the local requirement.txt file (see requirement.example.txt for the
// expected format) and returns an issue object shaped like lib/jira.js's
// fetchIssue(), so it drops straight into generateTestCases()/buildWorkbook().
function loadRequirementFromFile(filePath = DEFAULT_FILE) {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Requirement file not found at ${filePath}. Copy requirement.example.txt to ` +
      `requirement.txt and paste your ticket details in.`
    );
  }

  const raw = stripComments(fs.readFileSync(filePath, 'utf8'));
  if (!raw.trim()) {
    throw new Error(`${filePath} is empty. Paste your Jira ticket requirements into it first.`);
  }

  const key = parseField(raw, 'Key') || 'LOCAL-1';
  const summary = parseField(raw, 'Summary');
  const issueType = parseField(raw, 'Type') || 'Story';
  const priority = parseField(raw, 'Priority') || 'Medium';
  const status = parseField(raw, 'Status') || 'To Do';
  const labels = parseField(raw, 'Labels');
  const components = parseField(raw, 'Components');

  // Everything between "Description:" and "Comments:" (or end of file) is the
  // description; everything after "Comments:" is the comment thread.
  const descMatch = raw.match(/Description\s*:\s*\n([\s\S]*?)(?:\nComments\s*:\s*\n([\s\S]*))?$/i);
  const description = descMatch ? descMatch[1].trim() : raw.trim();
  const comments = (descMatch && descMatch[2]) ? descMatch[2].trim() : '';

  if (!summary && !description) {
    throw new Error(
      `Could not find a "Summary:" or "Description:" section in ${filePath}. ` +
      `See requirement.example.txt for the expected format.`
    );
  }

  return {
    key,
    url: '(pasted from requirement.txt — no Jira access)',
    summary,
    description,
    issueType,
    priority,
    status,
    labels,
    components,
    comments,
    attachmentCount: 0
  };
}

module.exports = { loadRequirementFromFile };
