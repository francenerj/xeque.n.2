import type { SoundPackId } from "@/lib/audio/chessSounds";
import type { BoardThemeId } from "@/types/chess";

export type CosmeticType = "board_theme" | "sound_pack" | "frame";

export interface CosmeticItem {
  id: string;
  itemType: CosmeticType;
  name: string;
  description: string;
  price: number;
  previewValue: string;
  /** Preview extra para temas (claro/escuro) */
  colors?: [string, string];
  soundPack?: SoundPackId;
  themeId?: BoardThemeId;
  frameClass?: string;
}

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Temas de Tabuleiro
  {
    id: "theme_emerald",
    itemType: "board_theme",
    themeId: "emerald",
    name: "Esmeralda Xeque2",
    description: "O tema oficial de alto contraste do Xeque2.",
    price: 0,
    previewValue: "emerald",
    colors: ["#d9e6dc", "#2b6f57"],
  },
  {
    id: "theme_wood",
    itemType: "board_theme",
    themeId: "wood",
    name: "Madeira Clássica",
    description: "Visual tradicional de clube de xadrez com tons quentes.",
    price: 80,
    previewValue: "wood",
    colors: ["#eedcc1", "#9f6b43"],
  },
  {
    id: "theme_slate",
    itemType: "board_theme",
    themeId: "slate",
    name: "Ardósia Noturna",
    description: "Minimalista e suave para longas sessões à noite.",
    price: 120,
    previewValue: "slate",
    colors: ["#cbd5e1", "#334155"],
  },
  {
    id: "theme_neon",
    itemType: "board_theme",
    themeId: "neon",
    name: "Neon Cyber",
    description: "Estética futurista em azul-elétrico e ciano.",
    price: 180,
    previewValue: "neon",
    colors: ["#cbd5f5", "#253159"],
  },

  // Pacotes de Som (Web Audio)
  {
    id: "sound_classic",
    itemType: "sound_pack",
    soundPack: "classic",
    name: "Som Clássico",
    description: "Clique suave e equilibrado em cada lance.",
    price: 0,
    previewValue: "classic",
  },
  {
    id: "sound_wood",
    itemType: "sound_pack",
    soundPack: "wood",
    name: "Madeira Seca",
    description: "Timbre grave e tátil lembrando peças de torneio.",
    price: 60,
    previewValue: "wood",
  },
  {
    id: "sound_arcade",
    itemType: "sound_pack",
    soundPack: "arcade",
    name: "Arcade Retro",
    description: "Beeps nostálgicos para partidas blitz e Puzzle Rush.",
    price: 100,
    previewValue: "arcade",
  },

  // Molduras de Perfil
  {
    id: "frame_none",
    itemType: "frame",
    name: "Sem Moldura",
    description: "Visual limpo e discreto.",
    price: 0,
    previewValue: "none",
    frameClass: "ring-1 ring-white/20",
  },
  {
    id: "frame_emerald",
    itemType: "frame",
    name: "Esmeralda Real",
    description: "Anel luminoso em verde-esmeralda.",
    price: 75,
    previewValue: "emerald",
    frameClass: "ring-2 ring-emerald-400 shadow-lg shadow-emerald-500/30",
  },
  {
    id: "frame_amber",
    itemType: "frame",
    name: "Chama Dourada",
    description: "Destaque âmbar digno de ofensivas épicas.",
    price: 140,
    previewValue: "amber",
    frameClass: "ring-2 ring-amber-400 shadow-lg shadow-amber-500/35",
  },
  {
    id: "frame_cyan",
    itemType: "frame",
    name: "Mestre Ciano",
    description: "Borda de brilho ciano para jogadores brilhantes (!!).",
    price: 220,
    previewValue: "cyan",
    frameClass: "ring-2 ring-cyan-400 shadow-lg shadow-cyan-500/40",
  },
];

export const DEFAULT_FREE_UNLOCKS = ["theme_emerald", "sound_classic", "frame_none"];

export function getFrameClass(frameId?: string | null): string {
  const item = COSMETIC_CATALOG.find(
    (c) => c.itemType === "frame" && c.previewValue === frameId
  );
  return item?.frameClass ?? "ring-1 ring-white/20";
}
