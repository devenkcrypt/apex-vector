"use client";

import {
    SandpackProvider,
    SandpackLayout,
    SandpackCodeEditor,
    SandpackPreview,
    SandpackFileExplorer,
    SandpackPredefinedTemplate
} from "@codesandbox/sandpack-react";
import { useTheme } from "next-themes";

interface LivePreviewProps {
    files: Record<string, string>;
    targetTech?: string;
}

export function LivePreview({ files, targetTech = "Next.js" }: LivePreviewProps) {
    const { theme } = useTheme();

    const getTemplate = (tech: string): SandpackPredefinedTemplate => {
        const t = tech.toLowerCase();
        if (t.includes("vue")) return "vue";
        if (t.includes("svelte")) return "svelte";
        if (t.includes("angular")) return "angular";
        if (t.includes("solid")) return "solid";
        return "react"; // Default to React (covers Next.js mock)
    };

    const template = getTemplate(targetTech);

    // Mocks for Next.js modules to prevent "invariant expected app router to be mounted" errors in Sandpack
    const nextMocks = {
        "/node_modules/next/navigation.js": `
            export function useRouter() {
                return {
                    push: (href) => console.log("Navigating to:", href),
                    replace: (href) => console.log("Replacing with:", href),
                    prefetch: () => {},
                    back: () => console.log("Back"),
                    forward: () => console.log("Forward"),
                    refresh: () => console.log("Refresh"),
                };
            }
            export function usePathname() { return "/"; }
            export function useSearchParams() { return new URLSearchParams(); }
            export function useParams() { return {}; }
            export function ServerInsertedHTMLContext() { return {}; }
            export function useServerInsertedHTML() { return {}; }
        `,
        "/node_modules/next/link.js": `
            import React from 'react';
            export default function Link({ children, href, ...props }) {
                return React.createElement('a', { href, ...props }, children);
            }
        `,
        "/node_modules/next/image.js": `
            import React from 'react';
            export default function Image({ src, alt, ...props }) {
                return React.createElement('img', { src, alt, ...props });
            }
        `,
        // Fix for legacy zone.js imports often found in Angular polyfills
        "/node_modules/zone.js/dist/zone.js": `import "zone.js";`
    };

    // Prepare files based on template
    let sandpackFiles: any = { ...files, ...nextMocks };

    // For React/Next.js, we often need an entry point shim if the AI generated 'app/page.tsx' but Sandpack expects 'App.js' or 'index.js'
    if (template === "react") {
        // Check if we have an entry point. If not, try to shim it.
        // The AI is instructed to generate 'app/page.tsx' for Next.js.
        // We can map that to App.js for the React preview.
        if (!sandpackFiles["/App.js"] && !sandpackFiles["/src/App.tsx"] && sandpackFiles["/app/page.tsx"]) {
            // Look for context providers
            const contextFiles = Object.keys(sandpackFiles).filter(path =>
                path.toLowerCase().includes('context') ||
                path.toLowerCase().includes('provider')
            );

            let appContent = `import Page from "./app/page";\nimport "./app/globals.css";\n`;
            let wrapperStart = '';
            let wrapperEnd = '';

            // If we find context files, try to wrap with them
            if (contextFiles.length > 0) {
                contextFiles.forEach((contextFile, index) => {
                    const providerName = contextFile.includes('Store') ? 'StoreProvider' :
                        contextFile.includes('Auth') ? 'AuthProvider' :
                            contextFile.includes('Theme') ? 'ThemeProvider' :
                                'Provider';
                    const importPath = contextFile.replace('/context/', './context/').replace('.tsx', '').replace('.ts', '');
                    appContent += `import { ${providerName} } from "${importPath}";\n`;
                    wrapperStart += `<${providerName}>`;
                    wrapperEnd = `</${providerName}>` + wrapperEnd;
                });
            }

            appContent += `
export default function App() {
  return ${wrapperStart}<Page />${wrapperEnd};
}
`;
            sandpackFiles["/App.js"] = appContent;
        }
    }

    return (
        <div className="w-full border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-2xl bg-zinc-950">
            <SandpackProvider
                template={template}
                theme={theme === "dark" ? "dark" : "light"}
                files={sandpackFiles}
                customSetup={{
                    dependencies: {
                        "lucide-react": "latest",
                        "clsx": "latest",
                        "tailwind-merge": "latest",
                        "date-fns": "latest",
                        "react-day-picker": "latest",
                        "class-variance-authority": "latest",
                        "@radix-ui/react-slot": "latest",
                        "react-router-dom": "latest",
                        "core-js": "latest",
                        "zone.js": "latest",
                        "rxjs": "latest",
                        "tslib": "latest",
                        "@angular/core": "latest",
                        "@angular/common": "latest",
                        "@angular/compiler": "latest",
                        "@angular/platform-browser": "latest",
                        "@angular/platform-browser-dynamic": "latest",
                    },
                }}
                options={{
                    externalResources: ["https://cdn.tailwindcss.com"],
                }}
            >
                <div className="flex flex-col">
                    {/* Top Section: File Explorer and Code Editor */}
                    <SandpackLayout style={{ height: "500px", borderBottom: "1px solid #27272a" }}>
                        <SandpackFileExplorer style={{ height: "100%" }} />
                        <SandpackCodeEditor style={{ height: "100%" }} showTabs closableTabs />
                    </SandpackLayout>

                    {/* Bottom Section: Full Width Preview */}
                    <SandpackLayout style={{ height: "800px" }}>
                        <SandpackPreview
                            style={{ height: "100%" }}
                            showNavigator
                            showOpenInCodeSandbox={false}
                        />
                    </SandpackLayout>
                </div>
            </SandpackProvider>
        </div>
    );
}
