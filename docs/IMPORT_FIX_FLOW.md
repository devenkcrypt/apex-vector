# Import Validation Flow

## How the Fix Works

```
┌─────────────────────────────────────────────────────────────┐
│                    USER UPLOADS PROJECT                      │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              GEMINI AI PROCESSES MIGRATION                   │
│  (with enhanced prompt instructions about imports)           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              AI GENERATES CODE FILES                         │
│  Example: app/page.tsx with <Package /> icon used           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│          🛡️ VALIDATION LAYER (NEW!)                         │
│                validateAndFixImports()                       │
│                                                              │
│  For each .tsx/.ts/.jsx/.js file:                           │
│  1. Scan for <ComponentName /> patterns                     │
│  2. Check if ComponentName is a lucide-react icon           │
│  3. Check if import exists                                  │
│  4. Add/update import statement automatically               │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│            FIXED CODE RETURNED TO USER                       │
│  All components properly imported - No errors!              │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              SANDPACK PREVIEW WORKS ✅                       │
│  All icons render correctly without "X is not defined"      │
└─────────────────────────────────────────────────────────────┘
```

## Example Transformation

### Input (from AI)
```tsx
export default function Page() {
  return (
    <footer>
      <Package className="h-6 w-6" />
      <Home className="h-6 w-6" />
    </footer>
  );
}
```

### After validateAndFixImports()
```tsx
import { Home, Package } from "lucide-react";

export default function Page() {
  return (
    <footer>
      <Package className="h-6 w-6" />
      <Home className="h-6 w-6" />
    </footer>
  );
}
```

**Note**: Icons are sorted alphabetically in the import statement.
