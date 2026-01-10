"use client";

import { useState, useCallback } from "react";
import { Upload, File, FileArchive, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FileUploadProps {
    onFilesSelected: (files: File[]) => void;
    isLoading?: boolean;
}

export function FileUpload({ onFilesSelected, isLoading }: FileUploadProps) {
    const [dragActive, setDragActive] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

    const handleDrag = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    }, []);

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setDragActive(false);
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const files = Array.from(e.dataTransfer.files);
                setSelectedFiles(files);
                onFilesSelected(files);
            }
        },
        [onFilesSelected]
    );

    const handleChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            e.preventDefault();
            if (e.target.files && e.target.files[0]) {
                const files = Array.from(e.target.files);
                setSelectedFiles(files);
                onFilesSelected(files);
            }
        },
        [onFilesSelected]
    );

    const removeFile = (index: number) => {
        const newFiles = [...selectedFiles];
        newFiles.splice(index, 1);
        setSelectedFiles(newFiles);
        onFilesSelected(newFiles);
    };

    return (
        <div className="w-full max-w-2xl mx-auto">
            <Card
                className={cn(
                    "border-2 border-dashed transition-colors duration-200 bg-white dark:bg-zinc-900",
                    dragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25",
                    isLoading && "opacity-50 pointer-events-none"
                )}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
            >
                <CardContent className="flex flex-col items-center justify-center py-10 space-y-4 text-center">
                    <div className="p-4 rounded-full bg-primary/10">
                        <Upload className="w-8 h-8 text-primary" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-lg font-semibold">
                            Drag & drop your files here
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Support for .aspx, .cs, or .zip archives
                        </p>
                    </div>
                    <div className="relative">
                        <Button variant="outline" onClick={() => document.getElementById("file-upload")?.click()}>
                            Browse Files
                        </Button>
                        <input
                            id="file-upload"
                            type="file"
                            multiple
                            className="hidden"
                            onChange={handleChange}
                            accept=".aspx,.cs,.zip"
                        />
                    </div>
                </CardContent>
            </Card>

            {selectedFiles.length > 0 && (
                <div className="mt-6 space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground">Selected Files</h4>
                    <div className="grid gap-2">
                        {selectedFiles.map((file, index) => (
                            <div
                                key={index}
                                className="flex items-center justify-between p-3 border rounded-lg bg-card"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded bg-primary/10">
                                        {file.name.endsWith(".zip") ? (
                                            <FileArchive className="w-4 h-4 text-primary" />
                                        ) : (
                                            <File className="w-4 h-4 text-primary" />
                                        )}
                                    </div>
                                    <div className="flex flex-col items-start">
                                        <span className="text-sm font-medium">{file.name}</span>
                                        <span className="text-xs text-muted-foreground">
                                            {(file.size / 1024).toFixed(2)} KB
                                        </span>
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() => removeFile(index)}
                                    disabled={isLoading}
                                >
                                    <X className="w-4 h-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
