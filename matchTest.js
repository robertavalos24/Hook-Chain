const names = ["Sam Clutch", "Sam Clutch - No Handle", "Sam Clutch w/ Sequins", "Sam Clutch - No Handle w/ Sequins"];

function findMatch(names, isNoHandle, hasSequins, hasFringe) {
    let bestMatch = null;
    let bestScore = -1;
    
    for (const name of names) {
        const lower = name.toLowerCase();
        const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
        const nameHasSequins = lower.includes('sequin');
        const nameHasFringe = lower.includes('fringe');
        
        if (nameHasNoHandle !== isNoHandle) continue;
        if (nameHasSequins !== hasSequins) continue;
        if (nameHasFringe !== hasFringe) continue;
        
        return name;
    }
    return null;
}
console.log(findMatch(names, true, true, false)); // Sam Clutch - No Handle w/ Sequins
console.log(findMatch(names, false, false, false)); // Sam Clutch
