const fs = require('fs');
const babel = require('@babel/core');

const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const plugin = function({ types: t }) {
  return {
    visitor: {
      CallExpression(path) {
        if (
          t.isMemberExpression(path.node.callee) &&
          t.isIdentifier(path.node.callee.property, { name: 'jsxDEV' })
        ) {
          const args = path.node.arguments;
          if (args.length >= 3) {
            const keyArg = args[2];
            
            // Check if keyArg contains a reference to "mapX_"
            let hasMapPrefix = false;
            
            path.get('arguments.2').traverse({
              StringLiteral(innerPath) {
                if (innerPath.node.value.startsWith('map') && innerPath.node.value.includes('_')) {
                  hasMapPrefix = true;
                }
              }
            });
            
            if (t.isStringLiteral(keyArg) && keyArg.value.startsWith('map') && keyArg.value.includes('_')) {
              hasMapPrefix = true;
            }

            if (hasMapPrefix) {
              // Replace with void 0
              args[2] = t.unaryExpression('void', t.numericLiteral(0));
            }
          }
        }
      }
    }
  };
};

try {
  const result = babel.transformSync(code, {
    plugins: [plugin],
    compact: true,
    sourceType: 'script'
  });
  fs.writeFileSync('assets/index-DvHwwmCa.js', result.code);
  console.log("Successfully undone bad keys with Babel!");
} catch (e) {
  console.error(e);
}
