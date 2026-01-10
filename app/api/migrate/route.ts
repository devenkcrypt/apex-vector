import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import JSZip from "jszip";

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

function detectSourceTech(files: Record<string, string>): string {
  const fileNames = Object.keys(files);
  
  if (fileNames.some(f => f.endsWith(".csproj") || f.endsWith(".sln") || f.endsWith(".aspx") || f.endsWith("web.config"))) {
    return ".NET (ASP.NET/Core)";
  }
  if (fileNames.some(f => f.endsWith("package.json"))) {
    // Check for specific frameworks in package.json if possible, but for now generic Node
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

    // Check if it's a zip or single file
    const isZip = file.name.endsWith(".zip");
    let contentToMigrate = "";
    let sourceTech = "Unknown";
    
    if (isZip) {
      const arrayBuffer = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);
      
      // Extract file structure and content
      const files: Record<string, string> = {};
      
      // Limit to text files to avoid binary data issues
      const promises: Promise<void>[] = [];
      
      zip.forEach((relativePath, zipEntry) => {
        // Optimization: Filter out binary/useless folders
        const isIgnored = relativePath.includes("/bin/") || 
                          relativePath.includes("/obj/") || 
                          relativePath.includes("/.git/") || 
                          relativePath.includes("/.vs/") || 
                          relativePath.includes("node_modules") ||
                          relativePath.includes("packages") ||
                          relativePath.includes("vendor") ||
                          relativePath.includes("__pycache__");
                          
        // Broader extension support for detection
        const isValidExtension = /\.(aspx|cs|config|css|js|json|ts|tsx|jsx|java|xml|py|php|html|md)$/i.test(relativePath);

        if (!zipEntry.dir && !isIgnored && isValidExtension) {
          promises.push(
            zipEntry.async("string").then((content) => {
              // Optimization: Limit individual file size to 50KB to prevent context overflow
              if (content.length < 50000) {
                files[relativePath] = content;
              }
            })
          );
        }
      });
      
      await Promise.all(promises);
      
      sourceTech = detectSourceTech(files);

      // Optimization: Limit total payload size
      contentToMigrate = JSON.stringify(files, null, 2);
      if (contentToMigrate.length > 500000) { // 500KB limit for prompt context safety
         console.warn("Payload too large, truncating...");
         contentToMigrate = contentToMigrate.substring(0, 500000) + "\n... (truncated)";
      }
      
    } else {
      contentToMigrate = await file.text();
      // Simple detection for single file
      if (file.name.endsWith(".cs") || file.name.endsWith(".aspx")) sourceTech = ".NET";
      else if (file.name.endsWith(".js") || file.name.endsWith(".ts")) sourceTech = "JavaScript/TypeScript";
      else if (file.name.endsWith(".py")) sourceTech = "Python";
      else if (file.name.endsWith(".java")) sourceTech = "Java";
    }

    // Gemini Prompt Engineering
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
      
      Rules:
      1. Analyze the source code structure and logic deeply.
      2. Convert server-side logic (e.g., C# Code-Behind, Java Servlets, Python Views) to equivalent modern frontend or API logic.
      3. Convert UI/Templates (e.g., .aspx, JSP, Jinja) to modern components (JSX/TSX, Vue Templates, etc.).
      4. Maintain the original business logic and functionality.
      5. If it's a Zip file, analyze the structure and provide a JSON response with the new file structure and contents.
      6. IMPORTANT: Use RELATIVE IMPORTS (e.g., "./components/ui/button") instead of aliases if possible to ensure compatibility.
      
      CRITICAL: You MUST output a COMPLETE, RUNNABLE project structure. 
      The output will be fed directly into a CodeSandbox/Sandpack environment.
      
      ABSOLUTELY NO "Hello World" placeholders. You must migrate the ACTUAL logic from the input files.
      If the input is a Login page, the output MUST be a Login page with inputs and buttons.
      
      IMPORTANT PREVIEW COMPATIBILITY RULES (for React/Next.js targets):
      1. The output will run in a CLIENT-SIDE ONLY environment (Sandpack React).
      2. DO NOT use Server Actions or "use server" if it breaks client-side preview (mock if necessary).
      3. Use standard \`useState\` and \`onSubmit\` for forms.
      4. Mock any backend/database calls with \`setTimeout\` and \`alert\` or state updates.
      
      You MUST include the following files with valid content (adapted for ${targetTech}):
      1. "package.json": With appropriate dependencies.
      2. Entry point files (e.g., "app/page.tsx" for Next.js, "src/App.tsx" for React).
      3. Configuration files (tsconfig.json, tailwind.config.js, etc.).
      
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
           ... other files
        ],
        "explanation": "Brief explanation of changes and the detected source technology used."
      }
      
      Do not include markdown formatting like \`\`\`json. Just the raw JSON string.
    `;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    
    // Clean up markdown code blocks if present
    const cleanJson = text.replace(/```json/g, "").replace(/```/g, "").trim();
    
    return NextResponse.json({
      ...JSON.parse(cleanJson),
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