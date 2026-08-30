const fs = require('fs');
let content = fs.readFileSync('src/store.tsx', 'utf8');

content = content.replace(
  /const \[gasUrl, setGasUrl\] = useState<string>\(\(\) => \{\n    return localStorage\.getItem\('hc_gas_url'\) \|\| "https:\/\/script\.google\.com\/macros\/s\/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN\/exec";\n  \}\);/,
  `const [gasUrl, setGasUrl] = useState<string>(() => {
    const stored = localStorage.getItem('hc_gas_url');
    return stored !== null ? stored : "https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec";
  });`
);

fs.writeFileSync('src/store.tsx', content);
