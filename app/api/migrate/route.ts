import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import JSZip from "jszip";
import { validateAndFixImports } from "./validateImports";

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

function detectSourceTech(files: Record<string, string>): string {
  const fileNames = Object.keys(files);
  
  if (fileNames.some(f => f.endsWith(".csproj") || f.endsWith(".sln") || f.endsWith(".aspx") || f.endsWith("web.config"))) {
    return ".NET (ASP.NET/Core)";
  }
  if (fileNames.some(f => f.endsWith("package.json"))) {
    return "Node.js/JavaScript";
  }
  if (fileNames.some(f => f.endsWith("pom.xml") || f.endsWith(".java"))) {
    return "Java (Maven/Gradle)";
  }
  if (fileNames.some(f => f.endsWith("requirements.txt") || f.endsWith("pyproject.toml") || f.endsWith(".py"))) {
    return "Python";
  }
  if (fileNames.some(f => f.endsWith(".php") || f.endsWith("composer.json"))) {
    return "PHP";
  }
  
  return "Unknown Legacy Code";
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const targetTech = (formData.get("targetTech") as string) || "Next.js";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const isZip = file.name.endsWith(".zip");
    let contentToMigrate = "";
    let sourceTech = "Unknown";
    
    if (isZip) {
      const arrayBuffer = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);
      
      const files: Record<string, string> = {};
      const promises: Promise<void>[] = [];
      
      zip.forEach((relativePath, zipEntry) => {
        const isIgnored = relativePath.includes("/bin/") || 
                          relativePath.includes("/obj/") || 
                          relativePath.includes("/.git/") || 
                          relativePath.includes("/.vs/") || 
                          relativePath.includes("node_modules") ||
                          relativePath.includes("packages") ||
                          relativePath.includes("vendor") ||
                          relativePath.includes("__pycache__");
                          
        const isValidExtension = /\.(aspx|cs|config|css|js|json|ts|tsx|jsx|java|xml|py|php|html|md)$/i.test(relativePath);

        if (!zipEntry.dir && !isIgnored && isValidExtension) {
          promises.push(
            zipEntry.async("string").then((content) => {
              if (content.length < 50000) {
                files[relativePath] = content;
              }
            })
          );
        }
      });
      
      await Promise.all(promises);
      sourceTech = detectSourceTech(files);

      contentToMigrate = JSON.stringify(files, null, 2);
      if (contentToMigrate.length > 500000) {
         console.warn("Payload too large, truncating...");
         contentToMigrate = contentToMigrate.substring(0, 500000) + "\n... (truncated)";
      }
      
    } else {
      contentToMigrate = await file.text();
      if (file.name.endsWith(".cs") || file.name.endsWith(".aspx")) sourceTech = ".NET";
      else if (file.name.endsWith(".js") || file.name.endsWith(".ts")) sourceTech = "JavaScript/TypeScript";
      else if (file.name.endsWith(".py")) sourceTech = "Python";
      else if (file.name.endsWith(".java")) sourceTech = "Java";
    }

    const model = genAI.getGenerativeModel({ 
      model: "gemini-3-flash-preview",
      safetySettings: [
        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      ]
    });
    
    const prompt = `
      You are an expert Universal Code Migration Architect.
      Your task is to migrate the following legacy code from **${sourceTech}** to a modern **${targetTech}** application.
      
      Target Tech Stack:
      - Framework: ${targetTech} (Assume latest stable version)
      - Language: TypeScript (preferred) or JavaScript
      - Styling: Tailwind CSS (if applicable to the framework)
      - UI Components: Shadcn/UI (if React/Next.js), or standard accessible components
      - Icons: Lucide React (if React/Next.js), or standard SVG icons
      
      CRITICAL SANDPACK COMPATIBILITY RULES - MUST FOLLOW STRICTLY:
      ═══════════════════════════════════════════════════════════
      
      1. **NO REACT CONTEXT OR PROVIDERS**:
         - DO NOT create any React Context (createContext, useContext)
         - DO NOT create Provider components
         - Use local component state (useState) or prop drilling instead
         - If state needs to be shared, lift it to the parent component
      
      2. **PROPER EXPORTS - EXTREMELY IMPORTANT**:
         - Every component MUST have a proper export
         - Use "export default function ComponentName" for main components
         - Use "export function ComponentName" or "export const ComponentName" for utility components
         - NEVER use just "function ComponentName" without export
         - Double-check ALL imports match the exports exactly
      
      3. **SELF-CONTAINED CODE**:
         - Every file must be complete and self-contained
         - Do not reference external services, APIs, or databases that don't exist
         - Mock all external dependencies with local state
         - Use setTimeout to simulate async operations
      
      4. **CLIENT-SIDE ONLY**:
         - The output runs in Sandpack (client-side only browser environment)
         - NO Server Actions, "use server", or server-side code
         - NO Next.js App Router features that require a server (useRouter from next/navigation will be mocked)
         - Use regular React patterns: useState, useEffect, event handlers
      
      5. **SIMPLE STATE MANAGEMENT**:
         - Use useState for local state
         - Use props to pass data between components
         - Store complex state in the parent component and pass down as props
         - Arrays and objects in state should use proper spread operators for updates
      
      6. **IMPORTS AND PATHS - CRITICAL**:
         - Use RELATIVE IMPORTS: "./components/..." NOT "@/components/..."
         - Ensure all imports point to files that actually exist in your output
         - **ALWAYS import components BEFORE using them**
         - **For lucide-react icons**: If you use ANY icon component like <Package />, <Home />, <User />, etc., you MUST import it:
           ✅ CORRECT: import { Package, Home, User } from "lucide-react";
           ❌ WRONG: Using <Package /> without importing it first
         - **Every component used in JSX MUST be imported at the top of the file**
         - Use default imports for default exports, named imports for named exports
         - Double-check: scan your entire file to ensure every component name in JSX has a corresponding import
      
      7. **WORKING CODE ONLY**:
         - Test your mental model: would this code run in a browser?
         - Every component must render something visible
         - Handle loading and error states explicitly
         - No incomplete functions or TODOs
      
      ═══════════════════════════════════════════════════════════
      
      MIGRATION APPROACH:
      1. Analyze the source code structure and business logic
      2. Convert server-side logic to client-side equivalents (mock APIs with local state)
      3. Convert UI/Templates to modern React components with proper TypeScript types
      4. Maintain ALL original business logic and functionality
      5. Create a complete, working application that demonstrates the migrated functionality
      
      You MUST include these files with COMPLETE, WORKING content:
      1. "package.json": All necessary dependencies
      2. "app/page.tsx": Main entry component (for Next.js target)
      3. "app/layout.tsx": Root layout with proper HTML structure
      4. "app/globals.css": Tailwind directives and any custom styles
      5. "lib/utils.ts": Utility functions (like cn for className merging)
      6. Any UI components used: "components/ui/button.tsx", etc.
      7. "tailwind.config.js" and "postcss.config.js": Standard configs
      
      EXAMPLE OF CORRECT EXPORT PATTERN:
      ❌ WRONG: function LoginForm() { ... } (no export)
      ✅ CORRECT: export default function LoginForm() { ... }
      
      ✅ CORRECT: export function Button() { ... }
      ✅ CORRECT: export const Button = () => { ... }
      
      EXAMPLE OF CORRECT STATE MANAGEMENT (NO CONTEXT):
      ❌ WRONG: Create StoreContext + StoreProvider
      ✅ CORRECT: 
        // In parent component:
        const [users, setUsers] = useState([]);
        // Pass to children:
        <UserList users={users} onUpdate={setUsers} />
      
      Input Type: ${isZip ? "Zip Archive (JSON representation of files)" : "Single File"}
      Filename: ${file.name}
      Detected Source Tech: ${sourceTech}
      
      Input Code/Content:
      ${contentToMigrate}
      
      Output Format:
      Return ONLY valid JSON with the following structure:
      {
        "migratedCode": "The full migrated code string (if single file)",
        "files": [
           { "path": "package.json", "content": "..." },
           { "path": "app/layout.tsx", "content": "..." },
           { "path": "app/page.tsx", "content": "..." },
           ... other files
        ],
        "explanation": "Brief explanation of changes and key architectural decisions made for Sandpack compatibility."
      }
      
      FINAL VALIDATION CHECKLIST - DO THIS BEFORE RETURNING:
      □ All components have proper exports
      □ All imports match the exports in the files
      □ All components used in JSX are imported (especially lucide-react icons)
      □ No React Context or Providers used
      □ No server-side code or APIs
      □ All state is managed with useState/props
      □ Code is self-contained and would run in a browser
      □ All file paths in imports point to files you're creating
      
      Do not include markdown formatting like \`\`\`json. Just the raw JSON string.
    `;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    
    const cleanJson = text.replace(/```json/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanJson);
    
    // Validate and fix imports in all generated files
    if (parsed.files && Array.isArray(parsed.files)) {
      parsed.files = parsed.files.map((file: { path: string; content: string }) => ({
        ...file,
        content: validateAndFixImports(file.content, file.path)
      }));
    }
    
    // Also validate the main migratedCode if it exists
    if (parsed.migratedCode) {
      parsed.migratedCode = validateAndFixImports(parsed.migratedCode, file.name);
    }
    
    return NextResponse.json({
      ...parsed,
      detectedSourceTech: sourceTech
    });

  } catch (error) {
    console.error("Migration Error:", error);
    return NextResponse.json(
      { error: "Failed to process migration", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}