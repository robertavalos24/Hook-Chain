const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// I replaced `</form>\n  </div>\n)}` but wait...
// In line 434 we have:
// <div className="fixed inset-0...">
//   <div className="bg-white ...">
//     <div className="p-5..."> (Header) </div>
//     <div className="p-5..."> (Body)
//       <form>
//         ...
//       </form>
//     </div>
//   </div>
// </div>
// )}

// So we need:
//       </form>
//     </div>
//   </div>
// </div>
// )}
// which is 3 divs before the `)}`. My replacement put `</div>\n)}`.

code = code.replace(/<\/form>\n\s+<\/div>\n\s+\)\}/, `</form>
            </div>
          </div>
        </div>
      )}`);

fs.writeFileSync('src/components/Recipes.tsx', code);
