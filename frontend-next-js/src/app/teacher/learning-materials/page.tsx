
"use client";

import { useState } from "react";
import { BookOpen, FileText, PlayCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import NotesPage from "../notes/page";
import StudyMaterialsPage from "../study-materials/page";

type MaterialTab = "notes" | "videos";

export default function LearningMaterialsPage() {
  const [activeTab, setActiveTab] = useState<MaterialTab>("notes");

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpen className="h-4 w-4" />
          Teacher Workspace
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          Learning Materials
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Manage your subject notes, documents, and video lessons in one place.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button
          variant={activeTab === "notes" ? "default" : "outline"}
          onClick={() => setActiveTab("notes")}
        >
          <FileText className="mr-2 h-4 w-4" />
          Notes & Documents
        </Button>

        <Button
          variant={activeTab === "videos" ? "default" : "outline"}
          onClick={() => setActiveTab("videos")}
        >
          <PlayCircle className="mr-2 h-4 w-4" />
          Video Modules
        </Button>
      </div>

      {activeTab === "notes" && <NotesPage />}

      {activeTab === "videos" && <StudyMaterialsPage />}
    </div>
  );
}
