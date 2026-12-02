import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPluginUI } from "molstar/lib/mol-plugin-ui";
import { DefaultPluginUISpec } from "molstar/lib/mol-plugin-ui/spec";
import type { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  PresetStructureRepresentations,
  presetStaticComponent,
  StructureRepresentationPresetProvider,
} from "molstar/lib/mol-plugin-state/builder/structure/representation-preset";
import { StructureElement, StructureProperties } from "molstar/lib/mol-model/structure";
import { MolScriptBuilder as MS } from "molstar/lib/mol-script/language/builder";
import { StateObjectRef } from "molstar/lib/mol-state";
import { Vec2 } from "molstar/lib/mol-math/linear-algebra";
import { ParamDefinition as PD } from "molstar/lib/mol-util/param-definition";
import { Color } from "molstar/lib/mol-util/color";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import { Button, Input, Select, Tabs, Toast } from "../../../shared/ui/components";
import { structureApi } from "../services/structure-api";

import "molstar/lib/mol-plugin-ui/skin/light.scss";
import "./ProteinStructureWorkspace.css";

const renderingStyles = ["ball-and-stick", "spheres", "sticks", "cartoon"] as const;
const colorThemes = ["element", "chain"] as const;

type RenderingStyle = (typeof renderingStyles)[number];
type StructureColorMode = (typeof colorThemes)[number];
type ColorThemeName = "element-symbol" | "chain-id";

interface ColorPresetParams {
  color: ColorThemeName;
}

interface PdbResidue {
  chainIdentifier: string;
  residueNumber: number;
  residueName: string;
  oneLetterCode: string;
}

interface PdbChain {
  chainIdentifier: string;
  residues: PdbResidue[];
}

interface PdbSequenceData {
  chains: PdbChain[];
  atomCount: number;
}

type InspectorTab = "sequence" | "selection" | "settings";

interface StructureNotice {
  variant: "success" | "error";
  title: string;
  message: string;
  retry?: () => void;
}

const aminoAcidCodes: Record<string, string> = {
  ALA: "A", ARG: "R", ASN: "N", ASP: "D", CYS: "C",
  GLN: "Q", GLU: "E", GLY: "G", HIS: "H", ILE: "I",
  LEU: "L", LYS: "K", MET: "M", PHE: "F", PRO: "P",
  SER: "S", THR: "T", TRP: "W", TYR: "Y", VAL: "V",
};

const colorThemeOptions = [
  ["element-symbol", "Element"],
  ["chain-id", "Chain"],
] as const;

const inspectorTabs = [
  { id: "sequence", label: "Sequence" },
  { id: "selection", label: "Selection" },
  { id: "settings", label: "Settings" },
];

function colorThemeName(mode: StructureColorMode): ColorThemeName {
  return mode === "chain" ? "chain-id" : "element-symbol";
}

function parsePdbSequence(source: string): PdbSequenceData {
  const chains = new Map<string, { residues: PdbResidue[]; seen: Set<string> }>();
  let atomCount = 0;

  for (const line of source.split(/\r\n|\r|\n/)) {
    if (!line.startsWith("ATOM  ")) {
      continue;
    }

    atomCount += 1;
    const residueName = line.slice(17, 20).trim().toUpperCase();
    const oneLetterCode = aminoAcidCodes[residueName];
    const residueNumber = Number.parseInt(line.slice(22, 26).trim(), 10);
    if (!oneLetterCode || !Number.isFinite(residueNumber)) {
      continue;
    }

    const chainIdentifier = line.slice(21, 22).trim();
    const insertionCode = line.slice(26, 27).trim();
    const key = `${residueNumber}:${insertionCode}:${residueName}`;
    let chain = chains.get(chainIdentifier);
    if (!chain) {
      chain = { residues: [], seen: new Set<string>() };
      chains.set(chainIdentifier, chain);
    }
    if (!chain.seen.has(key)) {
      chain.seen.add(key);
      chain.residues.push({
        chainIdentifier,
        residueNumber,
        residueName,
        oneLetterCode,
      });
    }
  }

  return {
    chains: Array.from(chains, ([chainIdentifier, chain]) => ({
      chainIdentifier,
      residues: chain.residues,
    })),
    atomCount,
  };
}

function residueFromLoci(
  loci: StructureElement.Loci,
): { chainIdentifier: string; residueNumber: number } | null {
  if (StructureElement.Loci.isEmpty(loci)) {
    return null;
  }
  const location = StructureElement.Loci.getFirstLocation(loci);
  if (!location) {
    return null;
  }
  const residueNumber = StructureProperties.residue.auth_seq_id(location);
  if (!Number.isFinite(residueNumber)) {
    return null;
  }
  return {
    chainIdentifier: StructureProperties.chain.auth_asym_id(location),
    residueNumber,
  };
}

const spheresPreset = StructureRepresentationPresetProvider<
  ColorPresetParams,
  StructureRepresentationPresetProvider.Result
>({
  id: "aditi-spheres",
  display: {
    name: "Spheres",
    group: "Aditi",
  },
  params: () => ({
    color: PD.Select("element-symbol", colorThemeOptions),
  }),
  async apply(ref, params, plugin) {
    const structure = StateObjectRef.resolveAndCheck(
      plugin.state.data,
      ref,
    );
    if (!structure) {
      return {};
    }

    const component = await presetStaticComponent(
      plugin,
      structure,
      "all",
    );
    if (!component) {
      return {};
    }

    const update = plugin.state.data.build();
    const representation =
      plugin.builders.structure.representation.buildRepresentation(
        update,
        component,
        {
          type: "spacefill",
          typeParams: {
            visuals: ["element-sphere"],
            sizeFactor: 0.8,
          },
          color: params.color,
        },
        { tag: "aditi-spheres" },
      );
    await update.commit({ revertOnError: true });
    return {
      components: { all: component },
      representations: { spheres: representation },
    };
  },
});

const sticksPreset = StructureRepresentationPresetProvider<
  ColorPresetParams,
  StructureRepresentationPresetProvider.Result
>({
  id: "aditi-sticks",
  display: {
    name: "Sticks",
    group: "Aditi",
  },
  params: () => ({
    color: PD.Select("element-symbol", colorThemeOptions),
  }),
  async apply(ref, params, plugin) {
    const structure = StateObjectRef.resolveAndCheck(
      plugin.state.data,
      ref,
    );
    if (!structure) {
      return {};
    }

    const component = await presetStaticComponent(
      plugin,
      structure,
      "all",
    );
    if (!component) {
      return {};
    }

    const update = plugin.state.data.build();
    const representation =
      plugin.builders.structure.representation.buildRepresentation(
        update,
        component,
        {
          type: "ball-and-stick",
          typeParams: {
            visuals: ["intra-bond", "inter-bond"],
            sizeFactor: 0.2,
          },
          color: params.color,
        },
        { tag: "aditi-sticks" },
      );
    await update.commit({ revertOnError: true });
    return {
      components: { all: component },
      representations: { sticks: representation },
    };
  },
});

const pluginRoots = new WeakMap<Element, Root>();
const pendingRootUnmounts = new WeakMap<Element, object>();

function renderPlugin(element: ReactNode, container: Element): Root {
  let root = pluginRoots.get(container);
  if (!root) {
    root = createRoot(container);
    pluginRoots.set(container, root);
  }

  pendingRootUnmounts.delete(container);
  root.render(element);
  return root;
}

function schedulePluginRootUnmount(container: Element, root: Root): void {
  const token = {};
  pendingRootUnmounts.set(container, token);
  Promise.resolve().then(() => {
    if (pendingRootUnmounts.get(container) !== token) {
      return;
    }

    pendingRootUnmounts.delete(container);
    if (pluginRoots.get(container) === root) {
      pluginRoots.delete(container);
    }
    root.unmount();
  });
}

function isRenderingStyle(value: string): value is RenderingStyle {
  return renderingStyles.some((style) => style === value);
}

function syncPluginTheme(plugin: PluginUIContext): void {
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue("--color-background")
    .trim();
  if (background) {
    plugin.canvas3d?.setProps({
      renderer: { backgroundColor: Color.fromHexStyle(background) },
    });
  }
}

async function applyRenderingStyle(
  plugin: PluginUIContext,
  style: RenderingStyle,
  colorMode: StructureColorMode,
): Promise<void> {
  const structures = plugin.managers.structure.hierarchy.selection.structures;
  if (structures.length === 0) {
    throw new Error("Render a PDB structure before changing its style.");
  }

  const color = colorThemeName(colorMode);
  if (style === "spheres") {
    await plugin.managers.structure.component.applyPreset(
      structures,
      spheresPreset,
      { color },
    );
    return;
  }

  if (style === "sticks") {
    await plugin.managers.structure.component.applyPreset(
      structures,
      sticksPreset,
      { color },
    );
    return;
  }

  const commonParams = {
    ignoreHydrogens: undefined,
    ignoreHydrogensVariant: undefined,
    ignoreLight: undefined,
    quality: "auto" as const,
    theme: { globalName: color, carbonColor: color },
  };
  if (style === "cartoon") {
    await plugin.managers.structure.component.applyPreset(
      structures,
      PresetStructureRepresentations["polymer-and-ligand"],
      commonParams,
    );
    return;
  }

  await plugin.managers.structure.component.applyPreset(
    structures,
    PresetStructureRepresentations["atomic-detail"],
    { ...commonParams, showCarbohydrateSymbol: false },
  );
}

export function ProteinStructureWorkspace() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lineNumbersRef = useRef<HTMLDivElement | null>(null);
  const inputDialogRef = useRef<HTMLDialogElement | null>(null);
  const pdbTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pluginRef = useRef<PluginUIContext | null>(null);
  const [pdbSource, setPdbSource] = useState("");
  const [pdbId, setPdbId] = useState("1CRN");
  const [structureName, setStructureName] = useState("");
  const [notice, setNotice] = useState<StructureNotice | null>(null);
  const [loading, setLoading] = useState(false);
  const [styleLoading, setStyleLoading] = useState(false);
  const [hasRenderedStructure, setHasRenderedStructure] = useState(false);
  const [isInputOpen, setIsInputOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(
    () => !window.matchMedia("(max-width: 1024px)").matches,
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("sequence");
  const [renderingStyle, setRenderingStyle] =
    useState<RenderingStyle>("ball-and-stick");
  const [colorMode, setColorMode] = useState<StructureColorMode>("element");
  const [selectedResidue, setSelectedResidue] = useState<{
    chainIdentifier: string;
    residueNumber: number;
  } | null>(null);
  const pdbSequence = useMemo(() => parsePdbSequence(pdbSource), [pdbSource]);
  const selectedPdbResidue = pdbSequence.chains
    .flatMap((chain) => chain.residues)
    .find(
      (residue) =>
        residue.chainIdentifier === selectedResidue?.chainIdentifier &&
        residue.residueNumber === selectedResidue?.residueNumber,
    );

  function dispatchResidueSelection(
    chainIdentifier: string,
    residueNumber: number,
    source: "viewer" | "sequence",
  ) {
    window.dispatchEvent(
      new CustomEvent("aditi:structure-residue-selected", {
        detail: { chainIdentifier, residueNumber, source },
      }),
    );
  }

  function selectResidueInViewer(
    chainIdentifier: string,
    residueNumber: number,
  ) {
    const plugin = pluginRef.current;
    const structureRef =
      plugin?.managers.structure.hierarchy.selection.structures[0];
    const structure = structureRef?.cell.obj?.data;
    if (!plugin || !structure) {
      return;
    }

    const loci = StructureElement.Loci.fromExpression(
      structure,
      MS.struct.generator.atomGroups({
        "chain-test": MS.core.rel.eq([
          MS.struct.atomProperty.macromolecular.auth_asym_id(),
          chainIdentifier,
        ]),
        "residue-test": MS.core.rel.eq([
          MS.struct.atomProperty.macromolecular.auth_seq_id(),
          residueNumber,
        ]),
      }),
    );
    if (!StructureElement.Loci.isEmpty(loci)) {
      plugin.managers.structure.selection.fromLoci("set", loci);
    }
  }

  useEffect(() => {
    let cancelled = false;
    let pluginInstance: PluginUIContext | null = null;
    let reactRoot: Root | null = null;
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    const target: HTMLDivElement = viewport;

    async function initialize() {
      try {
        const plugin = await createPluginUI({
          target,
          render: (element, container) => {
            if (cancelled) {
              return;
            }
            reactRoot = renderPlugin(element, container);
          },
          spec: {
            ...DefaultPluginUISpec(),
            layout: {
              initial: {
                isExpanded: false,
                showControls: false,
              },
            },
            components: {
              remoteState: "none",
            },
          },
        });

        pluginInstance = plugin;
        if (cancelled) {
          plugin.dispose();
          return;
        }

        pluginRef.current = plugin;
        plugin.managers.interactivity.setProps({ granularity: "residue" });
        syncPluginTheme(plugin);
      } catch (caught) {
        if (!cancelled) {
          setNotice({
            variant: "error",
            title: "Viewer unavailable",
            message:
              caught instanceof Error
                ? `Unable to initialize the 3D molecular viewer: ${caught.message}`
                : "Unable to initialize the 3D molecular viewer.",
          });
        }
      }
    }

    void initialize();

    return () => {
      cancelled = true;
      if (pluginInstance) {
        pluginInstance.dispose();
        if (pluginRef.current === pluginInstance) {
          pluginRef.current = null;
        }
      }
      if (reactRoot) {
        schedulePluginRootUnmount(target, reactRoot);
      }
    };
  }, []);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      if (pluginRef.current) {
        syncPluginTheme(pluginRef.current);
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleResidueSelection(event: Event) {
      const customEvent = event as CustomEvent<{
        chainIdentifier: string;
        residueNumber: number;
        source?: "viewer" | "sequence";
      }>;
      setSelectedResidue(customEvent.detail);
      if (customEvent.detail.source !== "viewer") {
        selectResidueInViewer(
          customEvent.detail.chainIdentifier,
          customEvent.detail.residueNumber,
        );
      }
    }

    function handleResidueCleared() {
      setSelectedResidue(null);
    }

    window.addEventListener(
      "aditi:structure-residue-selected",
      handleResidueSelection,
    );
    window.addEventListener(
      "aditi:structure-residue-cleared",
      handleResidueCleared,
    );
    return () =>
      {
        window.removeEventListener(
          "aditi:structure-residue-selected",
          handleResidueSelection,
        );
        window.removeEventListener(
          "aditi:structure-residue-cleared",
          handleResidueCleared,
        );
      };
  }, []);

  useEffect(() => {
    const dialog = inputDialogRef.current;
    if (!dialog) {
      return;
    }
    if (isInputOpen && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => pdbTextareaRef.current?.focus());
    } else if (!isInputOpen && dialog.open) {
      dialog.close();
    }
  }, [isInputOpen]);

  useEffect(() => {
    function handleOpenShortcut(event: KeyboardEvent) {
      if (event.key === "Escape" && isInputOpen) {
        event.preventDefault();
        setIsInputOpen(false);
        return;
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "o"
      ) {
        event.preventDefault();
        setNotice(null);
        setIsInputOpen(true);
      }
    }
    window.addEventListener("keydown", handleOpenShortcut);
    return () => window.removeEventListener("keydown", handleOpenShortcut);
  }, [isInputOpen]);

  async function renderPdbSource(
    source: string,
    label: string,
  ): Promise<void> {
    if (
      !source
        .split(/\r\n|\r|\n/)
        .some((line) => line.startsWith("ATOM  ") || line.startsWith("HETATM"))
    ) {
      throw new Error("The file does not contain PDB atom records.");
    }

    const plugin = pluginRef.current;
    if (!plugin) {
      throw new Error("The 3D molecular viewer is still initializing.");
    }

    await plugin.clear();
    const data = await plugin.builders.data.rawData({ data: source });
    const trajectory = await plugin.builders.structure.parseTrajectory(
      data,
      "pdb",
    );
    await plugin.builders.structure.hierarchy.applyPreset(
      trajectory,
      "default",
      {
        representationPreset: "atomic-detail",
        representationPresetParams: {
          theme: {
            globalName: colorThemeName(colorMode),
            carbonColor: colorThemeName(colorMode),
          },
        },
      },
    );
    setRenderingStyle("ball-and-stick");
    setStructureName(label);
    setSelectedResidue(null);
    setHasRenderedStructure(true);
    window.dispatchEvent(
      new CustomEvent("aditi:structure-loaded", { detail: { label } }),
    );
  }

  async function handleRender() {
    setNotice(null);
    if (!pdbSource.trim()) {
      setNotice({
        variant: "error",
        title: "PDB content required",
        message: "Paste PDB coordinates before rendering.",
      });
      return;
    }

    setLoading(true);
    setNotice(null);
    setHasRenderedStructure(false);
    try {
      const structure = await structureApi.importPdb(pdbSource);
      await renderPdbSource(pdbSource, "PDB structure");
      setIsInputOpen(false);
      setNotice({
        variant: "success",
        title: "Structure rendered",
        message: `${structure.residue_count} residues · ${structure.atom_count} atoms · backend validated.`,
      });
    } catch (caught) {
      setNotice({
        variant: "error",
        title: "Unable to render structure",
        message:
          caught instanceof Error
            ? caught.message
            : "Unable to render the PDB structure.",
        retry: () => void handleRender(),
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadPdbId(requestedId: string = pdbId) {
    const normalizedId = requestedId.trim().toUpperCase();
    if (!/^[0-9][A-Z0-9]{3}$/.test(normalizedId)) {
      setNotice({
        variant: "error",
        title: "Invalid PDB ID",
        message: "Enter a four-character RCSB PDB ID, such as 1CRN.",
      });
      return;
    }

    setNotice(null);
    setLoading(true);
    setHasRenderedStructure(false);
    try {
      const { source } = await structureApi.fetchRcsbSource(normalizedId);
      if (!source.includes("ATOM  ") && !source.includes("HETATM")) {
        throw new Error("The backend response did not contain PDB atom records.");
      }

      const structure = await structureApi.importPdb(source);
      setPdbSource(source);
      await renderPdbSource(source, normalizedId);
      setPdbId(normalizedId);
      setIsInputOpen(false);
      setNotice({
        variant: "success",
        title: `${normalizedId} loaded`,
        message: `${structure.residue_count} residues · ${structure.atom_count} atoms · backend validated.`,
      });
    } catch (caught) {
      setNotice({
        variant: "error",
        title: "Unable to fetch PDB",
        message:
          caught instanceof Error
            ? caught.message
            : `Unable to fetch ${normalizedId} from RCSB.`,
        retry: () => void handleLoadPdbId(normalizedId),
      });
    } finally {
      setLoading(false);
    }
  }

  async function handlePdbFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) {
      return;
    }

    setNotice(null);
    setLoading(true);
    setHasRenderedStructure(false);
    try {
      const source = await file.text();
      const structure = await structureApi.importPdb(source);
      const label = file.name.replace(/\.(pdb|ent|txt)$/i, "");
      setPdbSource(source);
      await renderPdbSource(source, label || "PDB structure");
      setIsInputOpen(false);
      setNotice({
        variant: "success",
        title: "Structure loaded",
        message: `${file.name} · ${structure.residue_count} residues · ${structure.atom_count} atoms · backend validated.`,
      });
    } catch (caught) {
      setNotice({
        variant: "error",
        title: "Unable to open structure",
        message:
          caught instanceof Error
            ? caught.message
            : "Unable to read the selected PDB file.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleRenderingStyleChange(value: string) {
    const style = value;
    if (!isRenderingStyle(style)) {
      return;
    }

    const plugin = pluginRef.current;
    if (!plugin) {
      setNotice({
        variant: "error",
        title: "Viewer unavailable",
        message: "The 3D molecular viewer is still initializing.",
      });
      return;
    }

    setNotice(null);
    setStyleLoading(true);
    try {
      await applyRenderingStyle(plugin, style, colorMode);
      setRenderingStyle(style);
    } catch (caught) {
      setNotice({
        variant: "error",
        title: "Unable to update representation",
        message:
          caught instanceof Error
            ? caught.message
            : "Unable to update the molecular representation.",
      });
    } finally {
      setStyleLoading(false);
    }
  }

  async function handleColorModeChange(value: string) {
    if (!colorThemes.includes(value as StructureColorMode)) {
      return;
    }
    const nextMode = value as StructureColorMode;
    const plugin = pluginRef.current;
    if (!plugin || !hasRenderedStructure) {
      setColorMode(nextMode);
      return;
    }

    setNotice(null);
    setStyleLoading(true);
    try {
      await applyRenderingStyle(plugin, renderingStyle, nextMode);
      setColorMode(nextMode);
    } catch (caught) {
      setNotice({
        variant: "error",
        title: "Unable to update colours",
        message:
          caught instanceof Error
            ? caught.message
            : "Unable to update the molecular colour scheme.",
      });
    } finally {
      setStyleLoading(false);
    }
  }

  function clearSelection() {
    pluginRef.current?.managers.structure.selection.clear();
    setSelectedResidue(null);
    window.dispatchEvent(new Event("aditi:structure-residue-cleared"));
  }

  function handleViewerClick(event: ReactMouseEvent<HTMLDivElement>) {
    const plugin = pluginRef.current;
    const canvas = viewportRef.current?.querySelector("canvas");
    const bounds = canvas?.getBoundingClientRect();
    if (!plugin?.canvas3d || !canvas || !bounds || !bounds.width || !bounds.height) {
      return;
    }

    const pick = plugin.canvas3d.identify(
      Vec2.create(
        ((event.clientX - bounds.left) * canvas.width) / bounds.width,
        ((event.clientY - bounds.top) * canvas.height) / bounds.height,
      ),
    );
    const pickedLoci = plugin.canvas3d.getLoci(pick?.id);
    if (!StructureElement.Loci.is(pickedLoci.loci)) {
      return;
    }

    const residue = residueFromLoci(pickedLoci.loci);
    if (!residue) {
      return;
    }

    plugin.managers.structure.selection.fromLoci("set", pickedLoci.loci);
    dispatchResidueSelection(
      residue.chainIdentifier,
      residue.residueNumber,
      "viewer",
    );
    selectResidueInViewer(residue.chainIdentifier, residue.residueNumber);
  }

  const pdbLineCount = Math.max(1, pdbSource.split(/\r\n|\r|\n/).length);
  const residueCount = pdbSequence.chains.reduce(
    (total, chain) => total + chain.residues.length,
    0,
  );
  const noticeToast = notice && (
    <Toast
      variant={notice.variant}
      title={notice.title}
      actions={
        notice.retry && (
          <Button type="button" variant="secondary" onClick={notice.retry}>
            Retry
          </Button>
        )
      }
      onDismiss={() => setNotice(null)}
    >
      {notice.message}
    </Toast>
  );

  return (
    <div className="protein-bench">
      <section className="protein-viewer" aria-label="Protein structure viewer">
        <div className="protein-viewer-stage">
          <div
            ref={viewportRef}
            className="protein-canvas"
            aria-label="Interactive molecular structure viewer"
            onClickCapture={handleViewerClick}
          />
          <div className="protein-viewer-toolbar">
            <div className="protein-toolbar-group">
              <Button
                type="button"
                variant="secondary"
                title="Open structure · Ctrl+O"
                aria-keyshortcuts="Control+o Meta+o"
                onClick={() => {
                  setNotice(null);
                  setIsInputOpen(true);
                }}
              >
                Open structure…
              </Button>
              {hasRenderedStructure && (
                <span className="protein-model-summary">
                  <strong>{structureName}</strong>
                  <span>{residueCount} residues</span>
                  <span>{pdbSequence.atomCount} atoms</span>
                </span>
              )}
            </div>
            <div className="protein-toolbar-group protein-toolbar-controls">
              <Select
                id="structure-rendering-style"
                label="Representation"
                value={renderingStyle}
                onChange={(event) =>
                  void handleRenderingStyleChange(event.target.value)
                }
                disabled={!hasRenderedStructure || loading || styleLoading}
              >
                <option value="ball-and-stick">Ball and stick</option>
                <option value="spheres">Spheres</option>
                <option value="sticks">Sticks</option>
                <option value="cartoon">Cartoon</option>
              </Select>
              <Select
                id="structure-color-mode"
                label="Colour"
                value={colorMode}
                onChange={(event) =>
                  void handleColorModeChange(event.target.value)
                }
                disabled={!hasRenderedStructure || loading || styleLoading}
              >
                <option value="element">Element</option>
                <option value="chain">Chain</option>
              </Select>
              <Button
                type="button"
                variant="secondary"
                aria-pressed={isInspectorOpen}
                onClick={() => setIsInspectorOpen((open) => !open)}
              >
                Inspector
              </Button>
            </div>
          </div>
          {!hasRenderedStructure && !loading && (
            <p className="protein-viewer-empty">
              No structure loaded. Open a PDB file or load 1CRN.
            </p>
          )}
          {loading && (
            <div className="protein-viewer-loading" role="status">
              <span className="ui-spinner" aria-hidden="true" />
              {pdbSource ? "Rendering structure…" : "Fetching structure…"}
            </div>
          )}
          {styleLoading && (
            <div className="protein-style-loading" role="status">
              <span className="ui-spinner" aria-hidden="true" />
              Updating representation
            </div>
          )}
          {!isInputOpen && notice && (
            <div className="protein-notice">{noticeToast}</div>
          )}
        </div>
        <div className="protein-sequence-strip" aria-label="Structure sequence">
          {pdbSequence.chains.length === 0 ? (
            <span className="protein-sequence-empty">
              Sequence appears after a protein structure loads.
            </span>
          ) : (
            pdbSequence.chains.map((chain) => (
              <div className="protein-sequence-chain" key={chain.chainIdentifier}>
                <span className="protein-sequence-chain-label">
                  {chain.chainIdentifier || "_"}
                </span>
                <div
                  className="protein-sequence-residues"
                  aria-label={`Residues for chain ${chain.chainIdentifier || "blank"}`}
                >
                  {chain.residues.map((residue) => {
                    const selected =
                      residue.chainIdentifier ===
                        selectedResidue?.chainIdentifier &&
                      residue.residueNumber === selectedResidue?.residueNumber;
                    return (
                      <button
                        key={`${residue.residueNumber}-${residue.residueName}`}
                        type="button"
                        className={`protein-residue ${
                          selected ? "protein-residue--selected" : ""
                        }`}
                        aria-label={`Select ${residue.residueName} ${residue.residueNumber}, chain ${chain.chainIdentifier || "blank"}`}
                        aria-pressed={selected}
                        title={`${residue.residueName} ${residue.residueNumber}`}
                        onClick={() =>
                          dispatchResidueSelection(
                            residue.chainIdentifier,
                            residue.residueNumber,
                            "sequence",
                          )
                        }
                      >
                        {residue.oneLetterCode}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <aside
        className={`protein-inspector ${
          isInspectorOpen ? "protein-inspector--open" : ""
        }`}
        aria-label="Structure inspector"
        hidden={!isInspectorOpen}
      >
        <header className="protein-inspector-header">
          <h2>Inspector</h2>
          <Button
            type="button"
            variant="ghost"
            aria-label="Close inspector"
            onClick={() => setIsInspectorOpen(false)}
          >
            ×
          </Button>
        </header>
        <Tabs
          items={inspectorTabs}
          activeId={inspectorTab}
          idPrefix="structure-inspector"
          ariaLabel="Structure inspector"
          onChange={(id) => {
            if (id === "sequence" || id === "selection" || id === "settings") {
              setInspectorTab(id);
            }
          }}
        />
        <div
          className="protein-inspector-content"
          role="tabpanel"
          id={`structure-inspector-panel-${inspectorTab}`}
          aria-labelledby={`structure-inspector-tab-${inspectorTab}`}
        >
          {inspectorTab === "sequence" && (
            <div className="protein-sequence-detail">
              {pdbSequence.chains.length === 0 ? (
                <p>No protein sequence found.</p>
              ) : (
                pdbSequence.chains.map((chain) => (
                  <section key={chain.chainIdentifier}>
                    <h3>Chain {chain.chainIdentifier || "_"}</h3>
                    <div className="protein-sequence-readout">
                      {chain.residues.map((residue) => {
                        const selected =
                          residue.chainIdentifier ===
                            selectedResidue?.chainIdentifier &&
                          residue.residueNumber ===
                            selectedResidue?.residueNumber;
                        return (
                          <button
                            key={`${residue.residueNumber}-${residue.residueName}`}
                            type="button"
                            className={`protein-residue ${
                              selected ? "protein-residue--selected" : ""
                            }`}
                            aria-label={`Select ${residue.residueName} ${residue.residueNumber}`}
                            aria-pressed={selected}
                            title={`${residue.residueName} ${residue.residueNumber}`}
                            onClick={() =>
                              dispatchResidueSelection(
                                residue.chainIdentifier,
                                residue.residueNumber,
                                "sequence",
                              )
                            }
                          >
                            {residue.oneLetterCode}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          )}
          {inspectorTab === "selection" && (
            <div className="protein-selection-detail">
              {selectedResidue ? (
                <>
                  <span>Residue</span>
                  <strong>
                    {selectedPdbResidue?.residueName ?? "Residue"}{" "}
                    {selectedResidue.residueNumber}
                  </strong>
                  <span>Chain</span>
                  <strong>{selectedResidue.chainIdentifier || "_"}</strong>
                </>
              ) : (
                <p>Select a residue in the viewer or sequence.</p>
              )}
              {selectedResidue && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={clearSelection}
                >
                  Clear selection
                </Button>
              )}
            </div>
          )}
          {inspectorTab === "settings" && (
            <div className="protein-settings">
              <p>Representation and colour are controlled from the viewer toolbar.</p>
              <Button
                type="button"
                variant="secondary"
                disabled={!hasRenderedStructure}
                onClick={() => pluginRef.current?.managers.camera.reset()}
              >
                Reset view
              </Button>
            </div>
          )}
        </div>
      </aside>

      <dialog
        ref={inputDialogRef}
        className="protein-open-dialog"
        aria-labelledby="protein-open-title"
        aria-modal="true"
        onCancel={(event) => {
          event.preventDefault();
          setIsInputOpen(false);
        }}
        onClose={() => setIsInputOpen(false)}
      >
        <header className="protein-dialog-header">
          <div>
            <h2 id="protein-open-title">Open structure</h2>
            <p>Paste PDB coordinates, open a local file, or fetch from RCSB.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            aria-label="Close dialog"
            onClick={() => setIsInputOpen(false)}
          >
            ×
          </Button>
        </header>
        <div className="protein-dialog-grid">
          <div className="protein-dialog-editor">
            <div className="protein-dialog-editor-header">
              <label htmlFor="pdb-source">PDB coordinates</label>
              <Button
                type="button"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                Open PDB file…
              </Button>
            </div>
            <div className="protein-code-editor">
              <div
                ref={lineNumbersRef}
                className="protein-line-numbers"
                aria-hidden="true"
              >
                {Array.from({ length: pdbLineCount }, (_, index) => (
                  <span key={index}>{index + 1}</span>
                ))}
              </div>
              <textarea
                ref={pdbTextareaRef}
                id="pdb-source"
                className="protein-pdb-textarea"
                value={pdbSource}
                onChange={(event) => {
                  setPdbSource(event.target.value);
                  setNotice(null);
                }}
                onScroll={(event) => {
                  if (lineNumbersRef.current) {
                    lineNumbersRef.current.scrollTop =
                      event.currentTarget.scrollTop;
                  }
                }}
                placeholder="Paste ATOM and HETATM records…"
                wrap="off"
                spellCheck={false}
                aria-label="PDB coordinate editor"
              />
            </div>
          </div>
          <div className="protein-dialog-actions">
            <Input
              id="pdb-id"
              label="RCSB PDB ID"
              value={pdbId}
              maxLength={4}
              onChange={(event) => setPdbId(event.target.value.toUpperCase())}
              hint="Four characters, e.g. 1CRN"
            />
            <Button
              type="button"
              variant="secondary"
              loading={loading}
              disabled={styleLoading}
              onClick={() => void handleLoadPdbId()}
            >
              Fetch from RCSB
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={loading}
              disabled={styleLoading}
              onClick={() => void handleLoadPdbId("1CRN")}
            >
              Load sample (1CRN)
            </Button>
          </div>
        </div>
        {isInputOpen && notice && (
          <div className="protein-dialog-notice">{noticeToast}</div>
        )}
        <footer className="protein-dialog-footer">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsInputOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={loading}
            disabled={styleLoading}
            onClick={() => void handleRender()}
          >
            Render PDB
          </Button>
        </footer>
      </dialog>
      <input
        ref={fileInputRef}
        className="protein-file-input"
        type="file"
        accept=".pdb,.ent,.txt"
        aria-label="Open local PDB file"
        onChange={(event) => void handlePdbFileChange(event)}
      />
    </div>
  );
}
