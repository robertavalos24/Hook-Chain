import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

// 1. Ensure ShoppingList is imported
if (!code.includes('import { ShoppingList }')) {
  const importSearch = `import { AlertTriangle, CheckCircle2, TrendingUp, DollarSign, Package, ShoppingBag, Download, Check, RotateCcw } from 'lucide-react';`;
  const importReplace = importSearch + `\nimport { ShoppingList } from './ShoppingList';`;
  code = code.replace(importSearch, importReplace);
}

// 2. Extract updateMaterial
const hookSearch = `const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl, isLoadingCloud } = useAppContext();`;
const hookReplace = `const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl, isLoadingCloud, updateMaterial } = useAppContext();`;
code = code.replace(hookSearch, hookReplace);

// 3. Inject ShoppingList below Metrics Row
const metricsEnd = `      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">`;
      
const replaceMetricsEnd = `      </div>

      <div className="mb-8">
        <ShoppingList orders={orders} materials={materials} recipes={recipes} updateMaterial={updateMaterial} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">`;
      
code = code.replace(metricsEnd, replaceMetricsEnd);

fs.writeFileSync('src/components/Dashboard.tsx', code);
