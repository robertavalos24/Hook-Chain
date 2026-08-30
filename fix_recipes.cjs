const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

content = content.replace(
  "const [notes, setNotes] = useState('');",
  "const [notes, setNotes] = useState('');\n  const [yarnLengthYards, setYarnLengthYards] = useState('');"
);

content = content.replace(
  "notes,\n      isHidden,",
  "notes,\n      yarnLengthYards: yarnLengthYards ? parseFloat(yarnLengthYards) : undefined,\n      isHidden,"
);

content = content.replace(
  "notes: notes,\n        isHidden:",
  "notes: notes,\n        yarnLengthYards: yarnLengthYards ? parseFloat(yarnLengthYards) : undefined,\n        isHidden:"
);

content = content.replace(
  "setNotes(recipe.notes || '');",
  "setNotes(recipe.notes || '');\n    setYarnLengthYards(recipe.yarnLengthYards?.toString() || '');"
);

content = content.replace(
  "setNotes('');",
  "setNotes('');\n    setYarnLengthYards('');"
);

fs.writeFileSync('src/components/Recipes.tsx', content);
