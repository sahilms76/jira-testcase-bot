require('dotenv').config();
const express = require('express');
const path = require('path');

// Jira URL workflow — kept in place for later, once Jira access is back.
// Not called right now unless INPUT_SOURCE=jira (see below).
const { fetchIssue } = require('./lib/jira');

// Local file workflow — reads ticket details pasted into requirement.txt.
// This is the active default while there's no Jira access.
const { loadRequirementFromFile } = require('./lib/requirementFile');

const { generateTestCases } = require('./lib/claude');
const { buildWorkbook } = require('./lib/excel');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Switch workflows via .env — no code changes needed:
//   INPUT_SOURCE=file  -> read requirement.txt (default; no Jira access needed)
//   INPUT_SOURCE=jira  -> fetch live from Jira using the ticket key/URL submitted
const INPUT_SOURCE = (process.env.INPUT_SOURCE || 'file').toLowerCase();

app.get('/api/config', (req, res) => {
  res.json({ inputSource: INPUT_SOURCE });
});

app.post('/api/generate', async (req, res) => {
  const { ticket } = req.body;

  try {
    let issue;

    if (INPUT_SOURCE === 'jira') {
      if (!ticket || !ticket.trim()) {
        return res.status(400).json({ error: 'Please provide a Jira ticket key or URL.' });
      }
      console.log(`[1/3] Fetching Jira ticket from: ${ticket}`);
      issue = await fetchIssue(ticket);
    } else {
      console.log('[1/3] Reading ticket requirements from requirement.txt...');
      issue = loadRequirementFromFile();
    }

    console.log(`[2/3] Asking Claude to generate test cases for ${issue.key}...`);
    const aiResult = await generateTestCases(issue);

    console.log(`[3/3] Building .xlsx (${aiResult.test_cases.length} test cases)...`);
    const wb = await buildWorkbook(issue, aiResult);
    const buffer = await wb.xlsx.writeBuffer();

    const filename = `${issue.key}_test_cases.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
    console.log(`Done: ${filename}`);
  } catch (err) {
    console.error('Generation failed:', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\nJira Test Case Bot running at http://localhost:${PORT}  (input source: ${INPUT_SOURCE})\n`);
});
