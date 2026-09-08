const fs = require('fs');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;
const t = require('@babel/types');

const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const ast = parser.parse(code, {
  sourceType: 'module',
  plugins: ['jsx']
});

let mapCount = 0;

traverse(ast, {
  CallExpression(path) {
    if (path.node.callee.property && path.node.callee.property.name === 'map') {
      const callback = path.node.arguments[0];
      if (callback && (t.isArrowFunctionExpression(callback) || t.isFunctionExpression(callback))) {
        
        let indexParamName = null;
        if (callback.params.length >= 2) {
            indexParamName = callback.params[1].name;
        } else {
            indexParamName = `_idx${mapCount}`;
            callback.params.push(t.identifier(indexParamName));
        }

        let addedKey = false;

        // Find the top-level jsxDEV calls returned by this callback
        path.traverse({
            CallExpression(jsxPath) {
                if (jsxPath.node.callee.property && jsxPath.node.callee.property.name === 'jsxDEV') {
                    // Make sure this jsxDEV is directly returned or in the body of the callback
                    // We don't want to add keys to nested jsxDEV calls unless they are inside an array, 
                    // but for simplicity, adding keys to the top-most jsxDEV returned is what we need.
                    
                    // Let's check if it's the direct return value
                    let isReturned = false;
                    let p = jsxPath.parentPath;
                    while (p && p !== path) {
                        if (p.isReturnStatement() || p.isArrowFunctionExpression()) {
                            isReturned = true;
                            break;
                        }
                        p = p.parentPath;
                    }

                    if (isReturned) {
                        // jsxDEV arguments: type, props, key, isStaticChildren, source, self
                        // We set the 3rd argument (index 2) to our index parameter
                        if (jsxPath.node.arguments.length >= 3) {
                            const currentKey = jsxPath.node.arguments[2];
                            if (t.isIdentifier(currentKey) && currentKey.name === 'undefined' || 
                                t.isUnaryExpression(currentKey) && currentKey.operator === 'void' ||
                                (t.isStringLiteral(currentKey) && currentKey.value === '')) {
                                jsxPath.node.arguments[2] = t.binaryExpression('+', t.stringLiteral(`map${mapCount}_`), t.identifier(indexParamName));
                                addedKey = true;
                            }
                        } else {
                            // Pad arguments to length 3
                            while(jsxPath.node.arguments.length < 2) {
                                jsxPath.node.arguments.push(t.objectExpression([]));
                            }
                            jsxPath.node.arguments[2] = t.binaryExpression('+', t.stringLiteral(`map${mapCount}_`), t.identifier(indexParamName));
                            addedKey = true;
                        }
                    }
                }
            }
        });
        
        if (addedKey) mapCount++;
      }
    }
  }
});

const output = generate(ast, {
  minified: true,
  jsescOption: { minimal: true }
}).code;

fs.writeFileSync('assets/index-DvHwwmCa.js', output);
console.log(`Updated ${mapCount} map callbacks with jsxDEV keys.`);
