const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const regex = /function[^{]*\{[^}]*ReadyMadeBagModal\.tsx[^}]*\}/;
// Actually just grep for the setState part of this component.
// It seems it's minified, so let's extract the start of the function and look at the states.
