const fs = require('fs');
const babel = require('@babel/core');

const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
let mapCounter = 0;

const plugin = function({ types: t }) {
  return {
    visitor: {
      CallExpression(path) {
        if (
          t.isMemberExpression(path.node.callee) &&
          t.isIdentifier(path.node.callee.property, { name: 'map' })
        ) {
          const callback = path.node.arguments[0];
          if (t.isArrowFunctionExpression(callback) || t.isFunctionExpression(callback)) {
            mapCounter++;
            const prefix = "map" + mapCounter + "_";
            
            let indexParam;
            if (callback.params.length >= 2) {
              indexParam = callback.params[1];
            } else {
              indexParam = path.scope.generateUidIdentifier("idx");
              callback.params.push(indexParam);
            }

            path.traverse({
              CallExpression(innerPath) {
                if (
                  t.isMemberExpression(innerPath.node.callee) &&
                  t.isIdentifier(innerPath.node.callee.property, { name: 'jsxDEV' })
                ) {
                  const args = innerPath.node.arguments;
                  if (args.length >= 3) {
                    const keyArg = args[2];
                    if (
                      t.isUnaryExpression(keyArg, { operator: 'void' }) ||
                      t.isIdentifier(keyArg, { name: 'undefined' }) ||
                      (t.isLogicalExpression(keyArg) && t.isIdentifier(keyArg.right, { name: indexParam.name })) || 
                      t.isIdentifier(keyArg, { name: indexParam.name }) // to catch the ones we already modified!
                    ) {
                      const itemParam = callback.params[0];
                      let keyExpr;
                      
                      // Create expression: "mapX_" + indexParam
                      const uniqueIndexExpr = t.binaryExpression('+', t.stringLiteral(prefix), indexParam);
                      
                      if (t.isIdentifier(itemParam)) {
                        keyExpr = t.logicalExpression(
                          '||',
                          t.memberExpression(itemParam, t.identifier('id')),
                          uniqueIndexExpr
                        );
                      } else {
                        keyExpr = uniqueIndexExpr;
                      }
                      
                      innerPath.node.arguments[2] = keyExpr;
                    }
                  }
                }
              }
            });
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
  console.log("Successfully patched index-DvHwwmCa.js with Babel!");
} catch (e) {
  console.error(e);
}
