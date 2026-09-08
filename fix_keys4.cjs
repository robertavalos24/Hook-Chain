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

// Pass 1: Remove all previously injected keys
traverse(ast, {
  CallExpression(path) {
    if (path.node.callee.property && path.node.callee.property.name === 'jsxDEV') {
      if (path.node.arguments.length >= 3) {
        const keyArg = path.node.arguments[2];
        if (t.isBinaryExpression(keyArg) && t.isStringLiteral(keyArg.left) && keyArg.left.value.startsWith('map')) {
          path.node.arguments[2] = t.unaryExpression('void', t.numericLiteral(0));
        }
      }
    }
  }
});

let mapCount = 0;

// Pass 2: Inject keys correctly only to top-level jsxDEV returned by map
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

        // We only want to add the key to jsxDEV nodes that are the direct return values of the callback.
        // We can do this by traversing the body of the callback and finding ReturnStatements (or the body itself if it's an expression)
        
        const processReturnExpr = (exprPath) => {
            if (exprPath.isCallExpression() && exprPath.node.callee.property && exprPath.node.callee.property.name === 'jsxDEV') {
                if (exprPath.node.arguments.length >= 3) {
                    exprPath.node.arguments[2] = t.binaryExpression('+', t.stringLiteral(`map${mapCount}_`), t.identifier(indexParamName));
                    addedKey = true;
                }
            } else if (exprPath.isConditionalExpression()) {
                processReturnExpr(exprPath.get('consequent'));
                processReturnExpr(exprPath.get('alternate'));
            } else if (exprPath.isLogicalExpression()) {
                processReturnExpr(exprPath.get('right'));
            }
        };

        const bodyPath = path.get('arguments.0.body');
        if (bodyPath.isBlockStatement()) {
            bodyPath.traverse({
                ReturnStatement(retPath) {
                    // Only process returns that belong to this function (not nested functions)
                    if (retPath.getFunctionParent() === path.get('arguments.0')) {
                        if (retPath.has('argument')) {
                            processReturnExpr(retPath.get('argument'));
                        }
                    }
                }
            });
        } else {
            processReturnExpr(bodyPath);
        }
        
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
console.log(`Cleaned keys and updated ${mapCount} map callbacks correctly.`);
