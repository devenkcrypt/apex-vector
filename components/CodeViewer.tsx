"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface CodeViewerProps {
    originalCode: string;
    migratedCode: string;
    fileName: string;
}

export function CodeViewer({ originalCode, migratedCode, fileName }: CodeViewerProps) {
    return (
        <div className="w-full h-full">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    <span className="text-muted-foreground">File:</span> {fileName}
                </h2>
                <Badge variant="outline">Comparison View</Badge>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[600px]">
                <Card className="h-full flex flex-col overflow-hidden border-destructive/20">
                    <CardHeader className="py-3 px-4 bg-destructive/5 border-b">
                        <CardTitle className="text-sm font-medium text-destructive">Legacy (.NET)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 flex-1 bg-zinc-950">
                        <ScrollArea className="h-full w-full">
                            <pre className="p-4 text-xs font-mono text-zinc-300 leading-relaxed whitespace-pre-wrap">
                                {originalCode || "// No code selected"}
                            </pre>
                        </ScrollArea>
                    </CardContent>
                </Card>

                <Card className="h-full flex flex-col overflow-hidden border-green-500/20">
                    <CardHeader className="py-3 px-4 bg-green-500/5 border-b">
                        <CardTitle className="text-sm font-medium text-green-600">Modern (Next.js)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 flex-1 bg-zinc-950">
                        <ScrollArea className="h-full w-full">
                            <pre className="p-4 text-xs font-mono text-green-300 leading-relaxed whitespace-pre-wrap">
                                {migratedCode || "// Waiting for migration..."}
                            </pre>
                        </ScrollArea>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
