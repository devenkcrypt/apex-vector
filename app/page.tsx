"use client";

import { useState, useMemo } from "react";
import { FileUpload } from "@/components/FileUpload";
import { LivePreview } from "@/components/LivePreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, ArrowRight, Code2, Sparkles, FileCode2, Download, CheckCircle2, Settings2 } from "lucide-react";

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [targetTech, setTargetTech] = useState("Next.js");
  const [migratedData, setMigratedData] = useState<{
    migratedCode?: string;
    files?: { path: string; content: string }[];
    explanation?: string;
    detectedSourceTech?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");

  const handleFilesSelected = async (selectedFiles: File[]) => {
    setFiles(selectedFiles);
    setError(null);
    setMigratedData(null);
  };

  const handleDownload = async () => {
    if (!migratedData) return;

    if (migratedData.files) {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      migratedData.files.forEach((file) => {
        zip.file(file.path, file.content);
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "migrated-project.zip";
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleMigrate = async () => {
    if (files.length === 0) return;

    setIsLoading(true);
    setError(null);
    setStreamingText("");
    setMigratedData(null);

    try {
      const file = files[0];
      let contentToMigrate = "";
      let fileName = file.name;
      let isZip = fileName.endsWith(".zip");
      let processedFiles: Record<string, string> | null = null;

      if (isZip) {
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        const arrayBuffer = await file.arrayBuffer();
        const loadedZip = await zip.loadAsync(arrayBuffer);

        const extractedFiles: Record<string, string> = {};
        const promises: Promise<void>[] = [];

        loadedZip.forEach((relativePath, zipEntry) => {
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
                  extractedFiles[relativePath] = content;
                }
              })
            );
          }
        });

        await Promise.all(promises);
        processedFiles = extractedFiles;
      } else {
        contentToMigrate = await file.text();
      }

      const payload = JSON.stringify({
        content: contentToMigrate,
        files: processedFiles,
        fileName: fileName,
        targetTech: targetTech,
      });

      if (payload.length > 4 * 1024 * 1024) {
        throw new Error("Project is too large to process. Please try uploading a smaller zip file or individual files.");
      }

      const response = await fetch("/api/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Migration failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Failed to start stream");

      let accumulatedText = "";
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        accumulatedText += chunk;
        setStreamingText(accumulatedText);
      }

      // Parse the final JSON
      const cleanJson = accumulatedText.replace(/```json/g, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);

      const { validateAndFixImports } = await import("@/lib/migration-utils");

      // Validate and fix imports on client side
      if (parsed.files && Array.isArray(parsed.files)) {
        parsed.files = parsed.files.map((file: { path: string; content: string }) => ({
          ...file,
          content: validateAndFixImports(file.content, file.path)
        }));
      }

      if (parsed.migratedCode) {
        parsed.migratedCode = validateAndFixImports(parsed.migratedCode, fileName);
      }

      setMigratedData(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const previewFiles = useMemo(() => {
    if (!migratedData?.files) return {};
    return migratedData.files.reduce((acc, file) => {
      const path = file.path.startsWith("/") ? file.path : `/${file.path}`;
      acc[path] = file.content;
      return acc;
    }, {} as Record<string, string>);
  }, [migratedData]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 selection:bg-primary/10">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <div className="w-10 h-10 p-0 rounded-lg flex items-center justify-center text-primary-foreground shadow-sm">
              <img src="/img/logo2.png" alt="Apex Vector Logo" height={80} width={80} />
            </div>
            <span className="text-xl">Apex Vector</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">Features</a>
            <a href="#" className="hover:text-foreground transition-colors">Docs</a>
            <Button size="sm">Get Started</Button>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6 max-w-[1400px]">
        {/* Hero Section */}
        <section className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium ">
            <Sparkles className="w-3 h-3" />
            <span>AI-Powered Code Migration</span>
          </div>
          <h1 className="text-4xl md:text-4xl font-bold tracking-tight leading-tight">
            Modernize your <span className="text-primary">Legacy Code</span> instantly.
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            Upload your legacy project files. Our AI engine detects the stack and converts it to your chosen modern framework.
          </p>
        </section>

        {/* Main Grid Layout */}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Left Column: Source */}
          <Card className="h-full border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <FileCode2 className="w-5 h-5 text-primary" />
                Project Source
              </CardTitle>
              <CardDescription>
                Upload your legacy project files (.zip, .cs, .java, .py, etc).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onFilesSelected={handleFilesSelected} isLoading={isLoading} />

              {migratedData?.detectedSourceTech && (
                <div className="mt-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-900/50 rounded-lg flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center text-green-600 dark:text-green-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs text-green-600 dark:text-green-400 font-medium uppercase tracking-wider">Detected Source</p>
                    <p className="font-semibold text-green-900 dark:text-green-100">{migratedData.detectedSourceTech}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right Column: Target & Actions */}
          <Card className="h-full border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col bg-white dark:bg-zinc-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Settings2 className="w-5 h-5 text-primary" />
                Configuration
              </CardTitle>
              <CardDescription>
                Select your target technology and start migration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 flex-1">
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Target Framework
                </label>
                <div className="relative">
                  <select
                    value={targetTech}
                    onChange={(e) => setTargetTech(e.target.value)}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 appearance-none"
                  >
                    <option value="Next.js">Next.js (React)</option>
                    <option value="React">React (Vite)</option>
                    <option value="Vue.js">Vue.js</option>
                    <option value="Svelte">Svelte</option>
                    <option value="Angular">Angular</option>
                    <option value="SolidJS">SolidJS</option>
                  </select>
                  <div className="absolute right-3 top-3 pointer-events-none text-muted-foreground">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  size="lg"
                  onClick={handleMigrate}
                  disabled={files.length === 0 || isLoading}
                  className="w-full text-base h-12"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Processing Migration...
                    </>
                  ) : (
                    <>
                      Start Migration
                      <ArrowRight className="ml-2 h-5 w-5" />
                    </>
                  )}
                </Button>
              </div>

              {error && (
                <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-sm font-medium">
                  {error}
                </div>
              )}

              {isLoading && streamingText && (
                <div className="mt-4 p-4 bg-zinc-100 dark:bg-zinc-800/50 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 animate-pulse">
                  <div className="flex items-center gap-2 mb-2">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span className="text-sm font-medium">AI is generating code...</span>
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground line-clamp-3 overflow-hidden">
                    {streamingText}
                  </div>
                </div>
              )}

              {migratedData && (
                <div className="space-y-4 pt-4 border-t animate-in fade-in slide-in-from-bottom-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-green-600 dark:text-green-400 font-medium">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Migration Successful !</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleDownload} className="gap-2">
                      <Download className="w-4 h-4" />
                      Download Zip
                    </Button>
                  </div>

                  {migratedData.explanation && (
                    <div className="text-sm text-muted-foreground bg-muted/50 p-4 rounded-lg border">
                      <p className="font-medium text-foreground mb-1">AI Analysis:</p>
                      {migratedData.explanation}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Live Preview Section */}
        {migratedData && (
          <section className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight">Live Preview</h2>
            </div>
            <div className="rounded-xl overflow-hidden border shadow-2xl">
              <LivePreview files={previewFiles} targetTech={targetTech} />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
