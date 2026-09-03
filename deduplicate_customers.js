import fs from 'fs';

// This is a test script to see logic
function isDifferentPerson(c1, c2) {
  if (c1.email && c2.email && c1.email.toLowerCase() !== c2.email.toLowerCase()) return true;
  if (c1.phone && c2.phone && c1.phone !== c2.phone) return true;
  return false;
}

