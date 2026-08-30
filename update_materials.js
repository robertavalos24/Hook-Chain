import fs from 'fs';

let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// 1. Update imports
const searchImports = `  Filter,\n  ShieldCheck\n} from 'lucide-react';`;
const replaceImports = `  Filter,\n  ShieldCheck,\n  Link as LinkIcon,\n  ExternalLink\n} from 'lucide-react';`;
code = code.replace(searchImports, replaceImports);

// 2. Add handleLinkChange
const searchHandleCostChange = `  const handleCostChange = (materialId: string, newCostValue: string) => {`;
const replaceHandleLinkChange = `  const handleLinkChange = (materialId: string, newLinkValue: string) => {
    updateMaterial(materialId, { link: newLinkValue.trim() || undefined });
    triggerAdjustPulse(materialId);
  };

  const handleCostChange = (materialId: string, newCostValue: string) => {`;
code = code.replace(searchHandleCostChange, replaceHandleLinkChange);

// 3. Add table header
const searchHeader = `<th className="px-2 py-1.5 text-left text-[11px] font-semibold text-stone-500 uppercase tracking-wider w-28">
                  Unit Cost
                </th>`;
const replaceHeader = `<th className="px-2 py-1.5 text-left text-[11px] font-semibold text-stone-500 uppercase tracking-wider w-40">
                  Product Link
                </th>
                <th className="px-2 py-1.5 text-left text-[11px] font-semibold text-stone-500 uppercase tracking-wider w-28">
                  Unit Cost
                </th>`;
code = code.replace(searchHeader, replaceHeader);

// 4. Add table cell
const searchCell = `{/* 3. Inline Unit Cost ($) */}
                    <td className="px-2 py-1.5 whitespace-nowrap">`;
const replaceCell = `{/* 3a. Inline Link */}
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <LinkIcon size={12} className="text-stone-400" />
                        <input
                          type="url"
                          defaultValue={material.link || ''}
                          key={\`\${material.id}-link-\${material.link}\`}
                          onBlur={e => handleLinkChange(material.id, e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-32 text-[10px] font-medium text-stone-600 bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-blue-400 rounded-md px-1.5 py-1 outline-none transition-colors"
                          placeholder="Paste Amazon URL..."
                        />
                        {material.link && (
                          <a 
                            href={material.link} 
                            target="_blank" 
                            rel="noreferrer"
                            className="p-1 hover:bg-stone-100 rounded text-stone-400 hover:text-blue-600 transition-colors"
                            title="Open Link"
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </td>
                    
                    {/* 3b. Inline Unit Cost ($) */}
                    <td className="px-2 py-1.5 whitespace-nowrap">`;
code = code.replace(searchCell, replaceCell);

fs.writeFileSync('src/components/Materials.tsx', code);
