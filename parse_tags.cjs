const fs = require('fs');
const code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');
const lines = code.split('\n');

let stack = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  // A very basic parser just to find mismatched tags.
  // We'll skip lines that are comments.
  if (line.trim().startsWith('{/*') || line.trim().startsWith('//')) continue;
  
  const tags = Array.from(line.matchAll(/<\/?([a-zA-Z0-9]+)[^>]*>/g));
  for (const match of tags) {
    const tagFull = match[0];
    const tagName = match[1];
    
    // Ignore self-closing
    if (tagFull.endsWith('/>')) continue;
    
    // Ignore single tags like input, img, hr, br, span
    if (['input', 'img', 'hr', 'br', 'span', 'strong', 'label', 'p', 'h3', 'code', 'button', 'ul', 'li', 'textarea', 'option', 'optgroup'].includes(tagName)) continue;
    
    if (tagFull.startsWith('</')) {
      if (stack.length === 0) {
        console.log('Error: Found closing tag without opening at line', i + 1, ':', tagFull);
      } else {
        const last = stack.pop();
        if (last.tagName !== tagName) {
          console.log('Error: Mismatched closing tag at line', i + 1, ':', tagFull, 'Expected closing for:', last.tagName, 'from line', last.line);
        }
      }
    } else {
      stack.push({ tagName, line: i + 1, tagFull });
    }
  }
}
