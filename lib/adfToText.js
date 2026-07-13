// Jira Cloud returns descriptions/comments as Atlassian Document Format (ADF),
// a JSON tree, not plain text. This walks the tree and flattens it to readable text.

function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;

  let out = '';

  if (node.type === 'text') {
    out += node.text || '';
  }

  if (Array.isArray(node.content)) {
    const childText = node.content.map(adfToText).join('');
    out += childText;
  }

  // Add line breaks after block-level elements so output stays readable
  const blockTypes = ['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote'];
  if (blockTypes.includes(node.type)) {
    out += '\n';
  }
  if (node.type === 'hardBreak') {
    out += '\n';
  }

  return out;
}

function extractPlainText(adfDoc) {
  if (!adfDoc) return '';
  return adfToText(adfDoc)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

module.exports = { extractPlainText };
