/**
 * Validates and fixes missing imports in TypeScript/JSX files
 * Specifically handles lucide-react icons and other common components
 */
export function validateAndFixImports(content: string, filePath: string): string {
  // Only process TypeScript/JSX files
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts') && !filePath.endsWith('.jsx') && !filePath.endsWith('.js')) {
    return content;
  }

  // 1. Fix relative paths and @/ aliases
  const pathParts = filePath.split(/[/\\]/).filter(Boolean);
  const depth = pathParts.length - 1;
  const relativeBase = depth === 0 ? './' : '../'.repeat(depth);

  // Fix common path errors for UI components and utils
  content = content.replace(/from\s+['"](\.\.\/)+components\/ui\/(.*?)['"]/g, (match, dots, name) => {
    return `from "${relativeBase}components/ui/${name}"`;
  });

  content = content.replace(/from\s+['"](\.\.\/)+lib\/utils['"]/g, (match) => {
    return `from "${relativeBase}lib/utils"`;
  });

  // Fix @/ imports to be relative
  content = content.replace(/from\s+['"]@\/(.*?)['"]/g, (match, path) => {
    return `from "${relativeBase}${path}"`;
  });

  // 2. Handle lucide-react icons
  const commonIcons = [
    'Package', 'Home', 'User', 'Settings', 'Menu', 'X', 'ChevronDown', 'ChevronUp', 
    'ChevronLeft', 'ChevronRight', 'Search', 'Filter', 'Download', 'Upload', 'Edit',
    'Trash', 'Save', 'Check', 'AlertCircle', 'Info', 'HelpCircle', 'Eye', 'EyeOff',
    'Copy', 'Share', 'Star', 'Heart', 'Bell', 'Mail', 'Phone', 'Calendar', 'Clock',
    'MapPin', 'Image', 'File', 'Folder', 'Link', 'ExternalLink', 'ArrowRight', 'ArrowLeft',
    'ArrowUp', 'ArrowDown', 'Plus', 'Minus', 'MoreVertical', 'MoreHorizontal', 'Grid',
    'List', 'Loader', 'RefreshCw', 'LogOut', 'LogIn', 'UserPlus', 'UserMinus', 'Users',
    'ShoppingCart', 'CreditCard', 'DollarSign', 'TrendingUp', 'TrendingDown', 'BarChart',
    'PieChart', 'Activity', 'Zap', 'Send', 'Paperclip', 'Lock', 'Unlock', 'Shield',
    'Award', 'Flag', 'Bookmark', 'Tag', 'Sun', 'Moon', 'Cloud', 'Wifi', 'WifiOff',
    'Github', 'Twitter', 'Facebook', 'Instagram', 'Linkedin', 'Youtube', 'Globe'
  ];

  const usedIcons = new Set<string>();
  const jsxPattern = /<(\w+)\s/g;
  let match;
  
  while ((match = jsxPattern.exec(content)) !== null) {
    const componentName = match[1];
    if (commonIcons.includes(componentName)) {
      usedIcons.add(componentName);
    }
  }

  const lucideImportRegex = /import\s+{[^}]*}\s+from\s+['"](lucide-react|@lucide\/react)['"]/;
  const hasLucideImport = lucideImportRegex.test(content);

  if (usedIcons.size > 0) {
    if (hasLucideImport) {
      content = content.replace(lucideImportRegex, (match) => {
        const existingImports = match.match(/{([^}]*)}/)?.[1] || '';
        const existingIconsSet = new Set(
          existingImports.split(',').map(s => s.trim()).filter(Boolean)
        );
        usedIcons.forEach(icon => existingIconsSet.add(icon));
        const allIcons = Array.from(existingIconsSet).sort().join(', ');
        return `import { ${allIcons} } from "lucide-react"`;
      });
    } else {
      const icons = Array.from(usedIcons).sort().join(', ');
      const newImport = `import { ${icons} } from "lucide-react";\n`;
      
      if (content.startsWith('"use client"') || content.startsWith("'use client'")) {
        content = content.replace(/(['"])use client\1;?\s*\n/, `$&\n${newImport}`);
      } else {
        content = newImport + content;
      }
    }
  }

  return content;
}
