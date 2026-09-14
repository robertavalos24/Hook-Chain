import fs from 'fs';

let settings = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');
settings = settings.replace(/alert\(/g, 'console.warn(');
fs.writeFileSync('src/StudioSettingsHub.tsx', settings);

let staging = fs.readFileSync('src/StagingAndAdminBar.tsx', 'utf8');
staging = staging.replace(/alert\(/g, 'console.warn(');
fs.writeFileSync('src/StagingAndAdminBar.tsx', staging);
