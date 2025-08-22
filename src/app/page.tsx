"use client";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { X } from "lucide-react";

import { useMemo, useState, type KeyboardEvent } from "react";
import {
  Sparkles,
  HelpCircle,
  Settings,
  User,
  ChevronDown,
  Shuffle,
  Download,
  Heart,
  ZoomIn,
  History as HistoryIcon,
  SlidersVertical,
  Wand2,
  PanelRightClose,
  PanelRightOpen,
  PanelLeftClose,
  PanelLeftOpen,
  GalleryHorizontal,
  Image as ImageIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { UploadButton } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/api/uploadthing/core";

type ModelKey = "sdxl" | "sd35" | "flux" | "play25" | "mj";
type RatioKey = "1:1" | "3:4" | "4:3" | "9:16" | "16:9";

type HistoryItem = {
  id: string;
  url: string;
  prompt: string;
  model: ModelKey;
  seed: number;
  cfg: number;
  steps: number;
  ratio: RatioKey;
  favorite?: boolean;
};

const BRAND = {
  name: "Nova Studio",
  accent: "#7C3AED",
  ring: "#8B5CF6",
};

const MODEL_LABEL: Record<ModelKey, string> = {
  sdxl: "Stable Diffusion XL",
  sd35: "Stable Diffusion 3.5",
  flux: "FLUX",
  play25: "Playground v2.5",
  mj: "MJ Mock",
};

const STYLE_PRESETS = [
  "Photoreal",
  "Cinematic",
  "Analog film",
  "Neon noir",
  "Watercolor",
  "Comic",
] as const;

const RATIO_OPTIONS: RatioKey[] = ["1:1", "3:4", "4:3", "9:16", "16:9"];

function randomImage(i: number, ratio: RatioKey) {
  // Placeholder images (no Next/Image to keep config simple)
  const base = 800;
  const [w, h] = (() => {
    switch (ratio) {
      case "1:1":
        return [base, base];
      case "3:4":
        return [Math.round(base * 0.75), base];
      case "4:3":
        return [base, Math.round(base * 0.75)];
      case "9:16":
        return [Math.round(base * 0.5625), base];
      case "16:9":
        return [base, Math.round(base * 0.5625)];
    }
  })();
  return `https://images.unsplash.com/photo-${
    1590000000000 + i
  }?auto=format&fit=crop&w=${w}&h=${h}&q=80`;
}

function genHistory(seedBase = 42): HistoryItem[] {
  const models: ModelKey[] = ["sdxl", "sd35", "flux", "play25", "mj"];
  const ratios: RatioKey[] = ["1:1", "3:4", "4:3", "9:16", "16:9"];
  return Array.from({ length: 16 }).map((_, i) => {
    const ratio = ratios[i % ratios.length]!;
    return {
      id: String(i + 1),
      url: randomImage(i + 1, ratio),
      prompt:
        i % 3 === 0
          ? "A cinematic portrait of a cyberpunk samurai, neon reflections, rain, dramatic lighting"
          : i % 3 === 1
          ? "Analog film photo of a mountain cabin at dawn, mist, soft light, Kodak Portra 400"
          : "Comic style astronaut riding a koi fish through space, vibrant, halftone shading",
      model: models[i % models.length]!,
      seed: seedBase + i * 13,
      cfg: 7 + (i % 4),
      steps: 28 + (i % 8) * 2,
      ratio,
      favorite: i % 5 === 0,
    };
  });
}

export default function StudioPage() {
  // Sidebar / panels
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  // Composer state
  const [model, setModel] = useState<ModelKey>("sdxl");
  const [styles, setStyles] = useState<Set<string>>(new Set(["Cinematic"]));
  const [prompt, setPrompt] = useState(
    "An ultra-detailed cinematic portrait of a celestial fox made of stardust, glowing eyes, volumetric lighting"
  );
  const [negPrompt, setNegPrompt] = useState(
    "low-res, blurry, artifacts, watermark, text"
  );
  const [cfg, setCfg] = useState<number>(7.5);
  const [steps, setSteps] = useState<number>(30);
  const [ratio, setRatio] = useState<RatioKey>("1:1");
  const [seed, setSeed] = useState<number>(123456);
  const [variations, setVariations] = useState<number>(1);
  const [batch, setBatch] = useState<boolean>(false);
  const [hires, setHires] = useState<boolean>(false);
  const [generating, setGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  // Gallery / history
  const [history, setHistory] = useState<HistoryItem[]>(() => genHistory());
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [compareOpen, setCompareOpen] = useState(false);
  const [abPos, setAbPos] = useState(50);

  const selectedItems = useMemo(() => {
    const ids = Array.from(selection);
    const map = new Map(history.map((h) => [h.id, h]));
    return ids.map((id) => map.get(id)).filter(Boolean) as HistoryItem[];
  }, [selection, history]);

  const a = selectedItems[0];
  const b = selectedItems[1];

  const tokenCount = useMemo(() => {
    // very rough approximation for a mock
    return Math.max(
      1,
      Math.ceil(prompt.split(/\s+/).filter(Boolean).length * 0.75)
    );
  }, [prompt]);

  const onToggleStyle = (s: string) => {
    const next = new Set(styles);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    setStyles(next);
  };

  const randomizeSeed = () =>
    setSeed(Math.floor(Math.random() * 1_000_000_000));

  const onGenerateReal = async () => {
    try {
      setGenerating(true);
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          cfg,
          steps,
          seed,
          ratio,
          imageUrl,
          hires,
        }),
      });
      if (!res.ok) {
        // fallback: keep UX responsive even if API fails
        const fallback: HistoryItem = {
          id: `f-${Date.now()}`,
          url: randomImage(Math.floor(Math.random() * 500), ratio),
          prompt,
          model,
          seed,
          cfg: Math.round(cfg * 10) / 10,
          steps,
          ratio,
          favorite: false,
        };
        setHistory((h) => [fallback, ...h].slice(0, 48));
        return;
      }
      const data = (await res.json()) as { url: string };
      const item: HistoryItem = {
        id: `g-${Date.now()}`,
        url: data.url,
        prompt,
        model,
        seed,
        cfg: Math.round(cfg * 10) / 10,
        steps,
        ratio,
        favorite: false,
      };
      const count = batch ? Math.max(variations, 4) : 1;
      const items = [
        item,
        ...Array.from({ length: count - 1 }).map((_, i) => ({
          ...item,
          id: `g-${Date.now()}-${i + 1}`,
        })),
      ];
      setHistory((h) => [...items, ...h].slice(0, 48));
    } finally {
      setGenerating(false);
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelection(next);
  };

  const subtleBorder = "border border-border/60";
  const glass =
    "backdrop-blur supports-[backdrop-filter]:bg-white/5 dark:supports-[backdrop-filter]:bg-white/5";

  const onComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      if (!generating) onGenerateReal();
    }
  };

  return (
    <TooltipProvider>
      {/* Background layers */}
      <div className="relative min-h-screen bg-background text-foreground">
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(124,58,237,0.10),transparent_60%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02)_0%,transparent_15%,transparent_85%,rgba(255,255,255,0.02)_100%)]"
        />

        {/* Top Bar */}
        <header
          className={["sticky top-0 z-30", "w-full", glass, subtleBorder].join(
            " "
          )}
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded bg-primary/20"
                style={{ boxShadow: `inset 0 0 0 1px ${BRAND.ring}20` }}
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
              </span>
              <span className="font-semibold">{BRAND.name}</span>
              <span className="ml-1">
                <Badge variant="secondary">Mock</Badge>
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Help">
                    <HelpCircle className="h-5 w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Help and keyboard shortcuts</TooltipContent>
              </Tooltip>

              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Settings">
                    <Settings className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[360px]">
                  <SheetHeader>
                    <SheetTitle>Settings</SheetTitle>
                  </SheetHeader>
                  <div className="mt-4 space-y-6 text-sm text-muted-foreground">
                    <p>This is a visual mock. No real settings yet.</p>
                    <div className="space-y-2">
                      <div className="text-foreground">Theme</div>
                      <div className="flex gap-2">
                        <Badge variant="secondary">Dark forced</Badge>
                        <Badge variant="outline">Subtle motion</Badge>
                      </div>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>

              <Button variant="ghost" size="icon" aria-label="Profile">
                <User className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 px-4 pb-6 pt-4 md:grid-cols-[280px_1fr] xl:grid-cols-[280px_1fr_320px]">
          {/* Left Sidebar */}
          <aside className="md:sticky md:top-[64px]">
            <Card className={["mb-4", subtleBorder].join(" ")}>
              <CardHeader className="py-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Models</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={
                      leftOpen ? "Collapse left panel" : "Expand left panel"
                    }
                    onClick={() => setLeftOpen((v) => !v)}
                  >
                    {leftOpen ? (
                      <PanelLeftClose className="h-5 w-5" />
                    ) : (
                      <PanelLeftOpen className="h-5 w-5" />
                    )}
                  </Button>
                </div>
                <CardDescription>Pick a base model</CardDescription>
              </CardHeader>
              {leftOpen && (
                <CardContent className="pt-0">
                  <ToggleGroup
                    type="single"
                    value={model}
                    onValueChange={(v) => v && setModel(v as ModelKey)}
                    className="grid grid-cols-2 gap-2"
                  >
                    <ToggleGroupItem
                      value="sdxl"
                      aria-label="Stable Diffusion XL"
                    >
                      SDXL
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="sd35"
                      aria-label="Stable Diffusion 3.5"
                    >
                      SD 3.5
                    </ToggleGroupItem>
                    <ToggleGroupItem value="flux" aria-label="FLUX">
                      FLUX
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="play25"
                      aria-label="Playground V2.5"
                    >
                      Play 2.5
                    </ToggleGroupItem>
                    <ToggleGroupItem value="mj" aria-label="MJ Mock">
                      MJ Mock
                    </ToggleGroupItem>
                  </ToggleGroup>

                  <Separator className="my-4" />

                  <div className="mb-2 text-sm font-medium text-muted-foreground">
                    Style Presets
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STYLE_PRESETS.map((s) => {
                      const active = styles.has(s);
                      return (
                        <button
                          key={s}
                          onClick={() => onToggleStyle(s)}
                          className={[
                            "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs transition",
                            active
                              ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                              : "bg-secondary/50 text-foreground/80 hover:bg-secondary",
                          ].join(" ")}
                          aria-pressed={active}
                          aria-label={`Preset ${s}`}
                        >
                          <Wand2 className="h-3.5 w-3.5" /> {s}
                        </button>
                      );
                    })}
                  </div>

                  <Separator className="my-4" />

                  <div className="text-xs text-muted-foreground">
                    Queue:{" "}
                    <Badge variant="secondary" className="ml-1 align-middle">
                      {generating ? "Generating..." : "Idle"}
                    </Badge>
                  </div>
                </CardContent>
              )}
            </Card>
          </aside>

          {/* Canvas + Gallery Center */}
          <section className="flex min-w-0 flex-col gap-4">
            {/* Prompt Composer */}
            <Card className={[subtleBorder].join(" ")}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Prompt Composer</CardTitle>
                  <Badge variant="outline" className="gap-1 text-xs">
                    <ImageIcon className="h-3.5 w-3.5" /> {MODEL_LABEL[model]}
                  </Badge>
                </div>
                <CardDescription>
                  Describe your vision. Shift+Enter to generate.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={onComposerKeyDown}
                  placeholder="A cinematic portrait of..."
                  className="min-h-[120px] resize-y"
                />

                <Collapsible>
                  <div className="flex items-center justify-between">
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="gap-1 px-2">
                        <HistoryIcon className="h-4 w-4 rotate-90 opacity-70" />{" "}
                        Negative prompt
                      </Button>
                    </CollapsibleTrigger>
                    <div className="text-xs text-muted-foreground">
                      Tokens ≈ {tokenCount}
                    </div>
                  </div>
                  <CollapsibleContent>
                    <Textarea
                      value={negPrompt}
                      onChange={(e) => setNegPrompt(e.target.value)}
                      placeholder="What to avoid..."
                      className="mt-2"
                    />
                  </CollapsibleContent>
                </Collapsible>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Guidance (CFG)</span>
                      <span className="text-foreground">{cfg.toFixed(1)}</span>
                    </div>
                    <Slider
                      value={[cfg]}
                      min={1}
                      max={15}
                      step={0.5}
                      onValueChange={(v) => setCfg(v[0] ?? 7.5)}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Steps</span>
                      <span className="text-foreground">{steps}</span>
                    </div>
                    <Slider
                      value={[steps]}
                      min={10}
                      max={60}
                      step={2}
                      onValueChange={(v) => setSteps(v[0] ?? 30)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">
                      Dimensions
                    </div>
                    <ToggleGroup
                      type="single"
                      value={ratio}
                      onValueChange={(v) => v && setRatio(v as RatioKey)}
                      className="flex flex-wrap gap-2"
                    >
                      {RATIO_OPTIONS.map((r) => (
                        <ToggleGroupItem
                          key={r}
                          value={r}
                          aria-label={`Ratio ${r}`}
                        >
                          {r}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">Seed</div>
                    <div className="flex gap-2">
                      <Input
                        value={seed}
                        onChange={(e) =>
                          setSeed(parseInt(e.target.value || "0") || 0)
                        }
                        className="flex-1"
                        inputMode="numeric"
                      />
                      <Button
                        variant="secondary"
                        onClick={randomizeSeed}
                        className="gap-1"
                      >
                        <Shuffle className="h-4 w-4" /> Random
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">
                      Variations
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={variations}
                        onChange={(e) =>
                          setVariations(
                            Math.max(
                              1,
                              Math.min(9, parseInt(e.target.value || "1") || 1)
                            )
                          )
                        }
                        className="w-20"
                        inputMode="numeric"
                      />
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <SlidersVertical className="h-3.5 w-3.5" /> Advanced
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Image Upload */}
                <div className="rounded-md border border-border/60 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-xs text-muted-foreground">
                      Reference Image (optional)
                    </div>
                    {imageUrl ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setImageUrl(null)}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <UploadButton<OurFileRouter, "imageUploader">
                      endpoint="imageUploader"
                      onClientUploadComplete={(res) => {
                        const url = res?.[0]?.url;
                        setImageUrl(url ?? null);
                      }}
                      onUploadError={() => {
                        // no-op; handled by component UI; keep UX simple
                      }}
                      appearance={{
                        button:
                          "ut-ready:bg-primary ut-ready:text-primary-foreground ut-uploading:cursor-not-allowed ut-uploading:bg-secondary",
                        container: "w-auto",
                      }}
                    />
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="upload preview"
                        className="h-16 w-16 rounded object-cover ring-1 ring-border/60"
                      />
                    ) : (
                      <div className="text-xs text-muted-foreground">
                        PNG, JPG up to 8MB
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={onGenerateReal}
                      disabled={generating}
                      className={[
                        "relative overflow-hidden",
                        "transition-transform hover:scale-[1.01]",
                      ].join(" ")}
                    >
                      <span
                        className="absolute inset-0 opacity-80"
                        style={{
                          background: `linear-gradient(135deg, ${BRAND.accent} 0%, ${BRAND.ring} 100%)`,
                        }}
                      />
                      <span className="relative inline-flex items-center gap-2">
                        <Sparkles className="h-4 w-4" />
                        {generating ? "Generating..." : "Generate"}
                      </span>
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="gap-1">
                          Options <ChevronDown className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onSelect={() => setBatch((v) => !v)}>
                          {batch ? "✓ " : ""} Batch x4
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setHires((v) => !v)}>
                          {hires ? "✓ " : ""} High-Res
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Badge
                      variant="secondary"
                      className="hidden items-center gap-1 sm:inline-flex"
                    >
                      <HistoryIcon className="h-3.5 w-3.5" /> Shift+Enter
                    </Badge>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Credit estimate:{" "}
                    <span className="text-foreground">
                      {batch ? Math.max(variations, 4) : variations}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Gallery */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GalleryHorizontal className="h-4 w-4 opacity-70" />
                <div className="text-sm text-muted-foreground">
                  Recent Generations
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selection.size > 0 && (
                  <Badge variant="outline">Compare: {selection.size}</Badge>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={selection.size < 2}
                  onClick={() => setCompareOpen(true)}
                >
                  Compare
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {history.map((item) => {
                const selected = selection.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={[
                      "group relative overflow-hidden rounded-md",
                      subtleBorder,
                      "transition-shadow hover:shadow-[0_6px_20px_-8px_rgba(124,58,237,0.35)]",
                      selected ? "ring-2 ring-primary" : "",
                    ].join(" ")}
                  >
                    <button
                      className="absolute inset-0 z-10"
                      onClick={() => toggleSelect(item.id)}
                      aria-label={selected ? "Deselect" : "Select for compare"}
                    />
                    <img
                      src={item.url}
                      alt={item.prompt}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02] group-hover:brightness-90"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 to-transparent opacity-80" />
                    <div className="absolute left-2 top-2 flex items-center gap-1">
                      <Badge
                        variant="secondary"
                        className="bg-background/70 text-[10px] backdrop-blur"
                      >
                        {MODEL_LABEL[item.model].split(" ")[0]}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {item.ratio}
                      </Badge>
                    </div>
                    <div className="absolute bottom-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="secondary"
                            className="h-8 w-8"
                            aria-label="Download"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Download</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="secondary"
                            className="h-8 w-8"
                            aria-label="Favorite"
                          >
                            <Heart className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Favorite</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="secondary"
                            className="h-8 w-8"
                            aria-label="Upscale"
                          >
                            <ZoomIn className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Upscale</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Utility Panel */}
          <aside className="hidden xl:sticky xl:top-[64px] xl:block">
            <Card className={[subtleBorder].join(" ")}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">History</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={
                      rightOpen ? "Collapse right panel" : "Expand right panel"
                    }
                    onClick={() => setRightOpen((v) => !v)}
                  >
                    {rightOpen ? (
                      <PanelRightClose className="h-5 w-5" />
                    ) : (
                      <PanelRightOpen className="h-5 w-5" />
                    )}
                  </Button>
                </div>
                <CardDescription>Recent runs and metadata</CardDescription>
              </CardHeader>
              {rightOpen && (
                <CardContent className="pt-0">
                  <ScrollArea className="h-[520px] pr-2">
                    <div className="space-y-3">
                      {history.slice(0, 10).map((h) => (
                        <div key={h.id} className="flex gap-3">
                          <img
                            src={h.url}
                            alt="thumb"
                            className="h-16 w-16 rounded object-cover"
                            loading="lazy"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm">{h.prompt}</div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              <Badge variant="outline" className="text-[10px]">
                                seed {h.seed}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                cfg {h.cfg}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                steps {h.steps}
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="text-[10px]"
                              >
                                {MODEL_LABEL[h.model]}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              )}
            </Card>
          </aside>
        </main>

        {/* Footer Status Bar */}
        <footer className="sticky bottom-0 z-20 mt-2 border-t border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="gap-1">
                <ImageIcon className="h-3.5 w-3.5" /> {MODEL_LABEL[model]}
              </Badge>
              <span>Seed {seed}</span>
              <span>CFG {cfg.toFixed(1)}</span>
              <span>Steps {steps}</span>
              <span>{ratio}</span>
            </div>
            <div className="flex items-center gap-2">
              {generating && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />{" "}
                  Generating...
                </div>
              )}
            </div>
          </div>
        </footer>

        {/* Compare Drawer */}
        <Drawer open={compareOpen} onOpenChange={setCompareOpen}>
          <DrawerContent className="max-h-[90vh]">
            <DrawerHeader>
              <DrawerTitle>Compare A/B</DrawerTitle>
            </DrawerHeader>
            <div className="mx-auto w-full max-w-[1100px] px-4 pb-4">
              {a && b ? (
                <div className="relative aspect-video overflow-hidden rounded-md border border-border/60">
                  <img
                    src={a.url}
                    alt="A"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-y-0 right-0"
                    style={{ width: `${100 - abPos}%` }}
                  >
                    <img
                      src={b.url}
                      alt="B"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={abPos}
                    onChange={(e) => setAbPos(parseInt(e.target.value))}
                    className="absolute bottom-2 left-1/2 z-10 w-1/2 -translate-x-1/2"
                  />
                  <div className="pointer-events-none absolute left-2 top-2 flex gap-1 text-[10px]">
                    <Badge variant="secondary">A</Badge>
                    <Badge variant="secondary">B</Badge>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-dashed p-10 text-center text-sm text-muted-foreground">
                  Select at least two images to compare.
                </div>
              )}
              <div className="mt-4 flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  Drag the slider to reveal image B on the right.
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelection(new Set())}
                  >
                    Clear selection
                  </Button>
                  <Button onClick={() => setCompareOpen(false)}>Close</Button>
                </div>
              </div>
            </div>
            <DrawerFooter />
          </DrawerContent>
        </Drawer>
      </div>
    </TooltipProvider>
  );
}
