import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";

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
    const body = await req.json();
    const { content, files, fileName, targetTech = "Next.js" } = body;

    if (!content && !files) {
      return NextResponse.json({ error: "No content provided" }, { status: 400 });
    }

    let contentToMigrate = "";
    let sourceTech = "Unknown";
    const isZip = !!files;
    
    if (isZip) {
      sourceTech = detectSourceTech(files);
      contentToMigrate = JSON.stringify(files, null, 2);
      
      if (contentToMigrate.length > 500000) {
         contentToMigrate = contentToMigrate.substring(0, 500000) + "\n... (truncated)";
      }
    } else {
      contentToMigrate = content;
      if (fileName?.endsWith(".cs") || fileName?.endsWith(".aspx")) sourceTech = ".NET";
      else if (fileName?.endsWith(".js") || fileName?.endsWith(".ts")) sourceTech = "JavaScript/TypeScript";
      else if (fileName?.endsWith(".py")) sourceTech = "Python";
      else if (fileName?.endsWith(".java")) sourceTech = "Java";
    }

    const model = genAI.getGenerativeModel({ 
      model: "gemini-1.5-flash",
      safetySettings: [
        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      ]
    });
    
    const prompt = `
      Migrate this ${sourceTech} project to ${targetTech}.
      
      Rules:
      1. NO React Context/Providers. Use local state (useState) and props.
      2. Use "export default function" for main components.
      3. All files must be self-contained for Sandpack (browser-only).
      4. Use relative imports (./components/...).
      5. Import ALL components and icons (lucide-react) used in JSX.
      6. Mock all external APIs/services with local state.
      
      Required Files:
      - package.json (dependencies)
      - app/page.tsx (main entry)
      - app/layout.tsx (root layout)
      - app/globals.css (tailwind)
      - lib/utils.ts (cn helper)
      - Necessary UI components (shadcn-like)
      
      Input Code:
      ${contentToMigrate}
      
      Return ONLY raw JSON:
      {
        "migratedCode": "string (if single file)",
        "files": [{ "path": "string", "content": "string" }],
        "explanation": "short string"
      }
    `;

    // Use streaming to avoid Vercel timeouts and provide faster feedback
    const result = await model.generateContentStream(prompt);
    
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of result.stream) {
            const text = chunk.text();
            controller.enqueue(encoder.encode(text));
          }
        } catch (err) {
          console.error("Stream error:", err);
          controller.error(err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });

  } catch (error) {
    console.error("Migration Error:", error);
    return NextResponse.json(
      { error: "Failed to process migration", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}