with open("src/components/Recipes.tsx", "r") as f:
    content = f.read()

get_family = """  const hiddenCount = useMemo(() => recipes.filter(r => Boolean(r.isHidden)).length, [recipes]);

  const getFamilyName = (recipeName: string) => {
    if (!recipeName) return 'Other';
    const n = recipeName.toLowerCase();
    if (n.includes('chelsea')) return 'Chelsea';
    if (n.includes('sam') || n.includes('clutch')) return 'Sam Clutch';
    return recipeName.split(/(w\\/|with)/i)[0].trim();
  };
"""
content = content.replace("  const hiddenCount = useMemo(() => recipes.filter(r => Boolean(r.isHidden)).length, [recipes]);", get_family)

families_grouping = """
  const families = useMemo(() => {
    const map = new Map<string, Recipe[]>();
    displayedRecipes.forEach(r => {
      const base = getFamilyName(r.name);
      if (!map.has(base)) map.set(base, []);
      map.get(base)!.push(r);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [displayedRecipes]);
"""

old_displayed = "}, [recipes, filterMode, searchQuery]);"
content = content.replace(old_displayed, old_displayed + families_grouping)

# Let's fix the undefined syncToFamily error if any? It's already there:
# const [syncToFamily, setSyncToFamily] = useState(false);

with open("src/components/Recipes.tsx", "w") as f:
    f.write(content)

