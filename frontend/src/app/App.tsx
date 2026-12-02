import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";

import type {
  PathwaySceneNode,
  PathwaySceneResponse,
} from "../core/types";

import { useBackendStatus } from "../shared/hooks";
import { Button } from "../shared/ui/components";

import {
  PathwayGraph,
  PathwayPropertiesPanel,
  PathwayExplorerPanel,
  SBMLImportPanel,
  type SBMLImportPanelHandle,
} from "../modules/pathways/components";

import { AlignmentWorkspace } from "../modules/alignment/components";
import { ProteinStructureWorkspace } from "../modules/structures/components";

import "./App.css";

type ModuleId = "pathways" | "alignment" | "structure";

interface ApplicationModule {
  id: ModuleId;
  name: string;
  subtitle: string;
  icon: string;
  description: string;
}

const modules: ApplicationModule[] = [
  {
    id: "pathways",
    name: "Pathway Maps",
    subtitle: "Metabolic Networks",
    icon: "⌘",
    description:
      "Explore metabolic reactions, metabolites, and biological pathways.",
  },
  {
    id: "alignment",
    name: "Sequence Alignment",
    subtitle: "Multiple Sequence Analysis",
    icon: "≋",
    description:
      "Compare biological sequences and investigate conservation patterns.",
  },
  {
    id: "structure",
    name: "Protein Structure",
    subtitle: "Molecular Visualization",
    icon: "⬡",
    description:
      "Explore molecular structures and connect sequence information to 3D models.",
  },
];

function App() {
  const [activeModule, setActiveModule] =
    useState<ModuleId>("pathways");

  const [themeMode, setThemeMode] = useState<"light" | "dark">(() =>
    localStorage.getItem("aditi-theme") === "dark" ? "dark" : "light",
  );
  const [densityMode, setDensityMode] = useState<"compact" | "comfortable">(
    () =>
      localStorage.getItem("aditi-density") === "comfortable"
        ? "comfortable"
        : "compact",
  );
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [activeCommandIndex, setActiveCommandIndex] = useState(0);
  const [selectedResidue, setSelectedResidue] = useState<{
    chainIdentifier: string;
    residueNumber: number;
  } | null>(null);
  const [structureName, setStructureName] = useState<string | null>(null);

  const [pathwayScene, setPathwayScene] =
    useState<PathwaySceneResponse | null>(null);
  const [pathwayName, setPathwayName] = useState<string | null>(null);

  const [selectedNodeIdentity, setSelectedNodeIdentity] =
    useState<string | null>(null);

  const [isVisualizationFullscreen, setIsVisualizationFullscreen] =
    useState(false);

  const backend = useBackendStatus();

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    localStorage.setItem("aditi-theme", themeMode);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.dataset.density = densityMode;
    localStorage.setItem("aditi-density", densityMode);
  }, [densityMode]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setIsCommandPaletteOpen(true);
        setCommandQuery("");
        setActiveCommandIndex(0);
      }

      if (event.key === "Escape") {
        setIsVisualizationFullscreen(false);
        setIsCommandPaletteOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    function handleResidueSelection(event: Event): void {
      const customEvent = event as CustomEvent<{
        chainIdentifier: string;
        residueNumber: number;
      }>;
      setSelectedResidue(customEvent.detail);
    }

    function handleResidueCleared(): void {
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
    return () => {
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
    function handleStructureLoaded(event: Event): void {
      const customEvent = event as CustomEvent<{ label: string }>;
      setStructureName(customEvent.detail.label);
    }

    window.addEventListener("aditi:structure-loaded", handleStructureLoaded);
    return () =>
      window.removeEventListener(
        "aditi:structure-loaded",
        handleStructureLoaded,
      );
  }, []);

  const selectedModule = modules.find(
    (module) => module.id === activeModule,
  )!;
  const pageTitle =
    activeModule === "pathways" && pathwayScene
      ? pathwayName ?? pathwayScene.pathway_identity
      : activeModule === "structure" && structureName
        ? structureName
        : selectedModule.name;
  const commandItems = [
    {
      label: "Open Pathway Maps",
      action: () => handleModuleChange("pathways"),
    },
    {
      label: "Open Sequence Alignment",
      action: () => handleModuleChange("alignment"),
    },
    {
      label: "Open Protein Structure",
      action: () => handleModuleChange("structure"),
    },
    {
      label: `Switch to ${themeMode === "light" ? "dark" : "light"} theme`,
      action: () =>
        setThemeMode((current) => (current === "light" ? "dark" : "light")),
    },
    {
      label: `Use ${densityMode === "compact" ? "comfortable" : "compact"} density`,
      action: () =>
        setDensityMode((current) =>
          current === "compact" ? "comfortable" : "compact",
        ),
    },
  ].filter((item) =>
    item.label.toLowerCase().includes(commandQuery.trim().toLowerCase()),
  );

  useEffect(() => {
    document.title = `${pageTitle} | ADITI`;
  }, [pageTitle]);

  const statusInformation = {
    connecting: {
      label: "Connecting",
      title: "Connecting to Backend",
      description: "Checking local API",
    },
    online: {
      label: "Backend online",
      title: "Backend Connected",
      description: "Aditi API is responding",
    },
    offline: {
      label: "Backend offline",
      title: "Backend Unavailable",
      description: "Check the Python API server",
    },
  }[backend.status];

  function handleModuleChange(moduleId: ModuleId): void {
    setActiveModule(moduleId);
    setIsVisualizationFullscreen(false);
    setIsCommandPaletteOpen(false);
  }

  function handlePathwayImported(
    scene: PathwaySceneResponse,
    fileName: string,
  ): void {
    setPathwayScene(scene);
    setPathwayName(fileName);
    setSelectedNodeIdentity(null);
  }

  return (
    <div
      className={`application ${
        densityMode === "comfortable" ? "density-comfortable" : ""
      } ${isVisualizationFullscreen ? "visualization-fullscreen" : ""}`}
    >
      <aside className="sidebar" aria-label="Workspace rail">
        <div className="brand" role="img" aria-label="ADITI molecular mark">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M8 4c18 6 18 18 0 24M24 4C6 10 6 22 24 28" />
            <path d="M11 8h10M8 14h16M8 20h16M11 26h10" />
          </svg>
        </div>

        <nav className="module-navigation" aria-label="Workspaces">
          {modules.map((module) => (
            <button
              key={module.id}
              type="button"
              className={`module-button ${
                activeModule === module.id ? "active" : ""
              }`}
              onClick={() => handleModuleChange(module.id)}
              aria-current={
                activeModule === module.id ? "page" : undefined
              }
              aria-label={module.name}
              title={module.name}
            >
              <span className="module-icon" aria-hidden="true">
                {module.icon}
              </span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <span className="brand-wordmark">ADITI</span>
            <span className="breadcrumb-separator" aria-hidden="true">
              /
            </span>
            <strong>{pageTitle}</strong>
          </nav>

          <div className="topbar-right">
            <Button
              type="button"
              variant="ghost"
              className="command-trigger"
              aria-label="Open command palette"
              aria-keyshortcuts="Control+k Meta+k"
              title="Command palette · Ctrl+K"
              onClick={() => {
                setIsCommandPaletteOpen(true);
                setCommandQuery("");
                setActiveCommandIndex(0);
              }}
            >
              <span aria-hidden="true">⌕</span>
              <span className="command-trigger-label">Commands</span>
              <kbd>Ctrl K</kbd>
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="density-toggle"
              aria-label={`Switch to ${
                densityMode === "compact" ? "comfortable" : "compact"
              } density`}
              aria-pressed={densityMode === "comfortable"}
              title="Toggle interface density"
              onClick={() =>
                setDensityMode((current) =>
                  current === "compact" ? "comfortable" : "compact",
                )
              }
            >
              {densityMode === "compact" ? "Compact" : "Comfortable"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="theme-toggle"
              aria-label={`Switch to ${
                themeMode === "light" ? "dark" : "light"
              } theme`}
              onClick={() =>
                setThemeMode((current) =>
                  current === "light" ? "dark" : "light",
                )
              }
            >
              <span aria-hidden="true">
                {themeMode === "light" ? "◐" : "☼"}
              </span>
              <span className="theme-toggle-label">
                {themeMode === "light" ? "Dark" : "Light"}
              </span>
            </Button>
          </div>
        </header>

        <section
          className={`workspace ${
            activeModule === "alignment"
              ? "workspace--alignment"
              : activeModule === "pathways"
                ? "workspace--pathways"
                : activeModule === "structure"
                  ? "workspace--structure"
                  : ""
          }`}
        >
          {activeModule === "pathways" && (
            <PathwayWorkspace
              availableLayouts={backend.availableLayouts}
              pathwayScene={pathwayScene}
              pathwayName={pathwayName}
              selectedNodeIdentity={selectedNodeIdentity}
              onNodeSelect={setSelectedNodeIdentity}
              onPathwayImported={handlePathwayImported}
              themeMode={themeMode}
              isFullscreen={isVisualizationFullscreen}
              onToggleFullscreen={() =>
                setIsVisualizationFullscreen((current) => !current)
              }
            />
          )}

          {activeModule === "alignment" && <AlignmentWorkspace />}

          {activeModule === "structure" && (
            <ProteinStructureWorkspace />
          )}
        </section>

        <footer className="status-bar" aria-label="Application status">
          <span className={`status-state status-state--${backend.status}`}>
            <span className="status-dot" aria-hidden="true" />
            API {statusInformation.label.toLowerCase()}
          </span>
          <span>
            Latency{" "}
            <code>
              {backend.latencyMs === null ? "—" : `${backend.latencyMs} ms`}
            </code>
          </span>
          <span>
            Selected{" "}
            <code>
              {selectedResidue
                ? `${selectedResidue.chainIdentifier}:${selectedResidue.residueNumber}`
                : "—"}
            </code>
          </span>
          <span className="status-version">ADITI 0.1.0</span>
        </footer>
      </main>

      {isCommandPaletteOpen && (
        <div
          className="command-palette-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsCommandPaletteOpen(false);
            }
          }}
        >
          <section
            className="command-palette"
            role="dialog"
            aria-modal="true"
            aria-labelledby="command-palette-title"
          >
            <h2 id="command-palette-title">Command palette</h2>
            <label className="sr-only" htmlFor="command-search">
              Search commands
            </label>
            <input
              id="command-search"
              autoFocus
              value={commandQuery}
              onChange={(event) => {
                setCommandQuery(event.target.value);
                setActiveCommandIndex(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && commandItems.length) {
                  event.preventDefault();
                  setActiveCommandIndex((index) =>
                    (index + 1) % commandItems.length,
                  );
                } else if (event.key === "ArrowUp" && commandItems.length) {
                  event.preventDefault();
                  setActiveCommandIndex((index) =>
                    (index - 1 + commandItems.length) % commandItems.length,
                  );
                } else if (
                  event.key === "Enter" &&
                  commandItems[activeCommandIndex]
                ) {
                  event.preventDefault();
                  commandItems[activeCommandIndex].action();
                  setIsCommandPaletteOpen(false);
                }
              }}
              placeholder="Search workspaces and settings"
              type="search"
            />
            <div className="command-list">
              {commandItems.length ? (
                commandItems.map((item, index) => (
                  <button
                    type="button"
                    key={item.label}
                    className={`command-entry ${
                      activeCommandIndex === index ? "active" : ""
                    }`}
                    onMouseEnter={() => setActiveCommandIndex(index)}
                    onClick={() => {
                      item.action();
                      setIsCommandPaletteOpen(false);
                    }}
                  >
                    {item.label}
                    <span aria-hidden="true">↵</span>
                  </button>
                ))
              ) : (
                <p className="command-empty">No matching command.</p>
              )}
            </div>
            <div className="command-palette-footer">
              <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
              <span><kbd>Esc</kbd> Close</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

interface PathwayWorkspaceProps {
  availableLayouts: string[];
  pathwayScene: PathwaySceneResponse | null;
  pathwayName: string | null;
  selectedNodeIdentity: string | null;
  onNodeSelect: (identity: string | null) => void;
  onPathwayImported: (
    scene: PathwaySceneResponse,
    fileName: string,
  ) => void;
  themeMode: "light" | "dark";
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

function PathwayWorkspace({
  availableLayouts,
  pathwayScene,
  pathwayName,
  selectedNodeIdentity,
  onNodeSelect,
  onPathwayImported,
  themeMode,
  isFullscreen,
  onToggleFullscreen,
}: PathwayWorkspaceProps) {
  const [isExplorerOpen, setIsExplorerOpen] = useState(false);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(
    () => window.innerWidth > 1024,
  );
  const [isCanvasDragOver, setIsCanvasDragOver] = useState(false);
  const importPanelRef = useRef<SBMLImportPanelHandle>(null);

  const selectedNode: PathwaySceneNode | null =
    pathwayScene?.nodes.find(
      (node) => node.identity === selectedNodeIdentity,
    ) ?? null;

  function handleNodeSelect(identity: string): void {
    onNodeSelect(identity);
    setIsPropertiesOpen(true);
    if (window.innerWidth <= 1024) {
      setIsExplorerOpen(false);
    }
  }

  function handleGraphNodeSelect(identity: string | null): void {
    onNodeSelect(identity);
    if (identity) {
      setIsPropertiesOpen(true);
      if (window.innerWidth <= 1024) {
        setIsExplorerOpen(false);
      }
    }
  }

  function handleExplorerToggle(): void {
    const shouldOpen = !isExplorerOpen;
    setIsExplorerOpen(shouldOpen);
    if (shouldOpen && window.innerWidth <= 1024) {
      setIsPropertiesOpen(false);
    }
  }

  function handleInspectorToggle(): void {
    const shouldOpen = !isPropertiesOpen;
    setIsPropertiesOpen(shouldOpen);
    if (shouldOpen && window.innerWidth <= 1024) {
      setIsExplorerOpen(false);
    }
  }

  function handleCanvasDragOver(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    if (event.dataTransfer.types.includes("Files")) {
      setIsCanvasDragOver(true);
    }
  }

  function handleCanvasDragLeave(event: DragEvent<HTMLDivElement>): void {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsCanvasDragOver(false);
    }
  }

  function handleCanvasDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsCanvasDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      importPanelRef.current?.selectDroppedFile(file);
    }
  }

  return (
    <div
      className={`pathway-workspace ${
        pathwayScene ? "pathway-workspace--loaded" : "pathway-workspace--empty"
      }`}
    >
      <SBMLImportPanel
        ref={importPanelRef}
        availableLayouts={availableLayouts}
        onImported={onPathwayImported}
      />

      <div
        className={`pathway-results ${
          pathwayScene && isPropertiesOpen
            ? "pathway-results--inspector-open"
            : ""
        }`}
      >
        <div className="visualization-canvas">
          <div className="canvas-grid" />
          {pathwayScene ? (
            <>
              <div className="workspace-toolbar">
                <div className="toolbar-left">
                  <span className="toolbar-context">
                    {pathwayName ?? pathwayScene.pathway_identity}
                  </span>
                  <span className="toolbar-divider" />
                  <span className="toolbar-context">Pathway graph</span>
                </div>

                <div className="toolbar-right">
                  <button
                    type="button"
                    className={`visualization-mode-button ${
                      isExplorerOpen ? "panel-active" : ""
                    }`}
                    onClick={handleExplorerToggle}
                    aria-pressed={isExplorerOpen}
                    title="Toggle pathway explorer"
                  >
                    Explorer
                  </button>

                  <button
                    type="button"
                    className={`visualization-mode-button ${
                      isPropertiesOpen ? "panel-active" : ""
                    }`}
                    onClick={handleInspectorToggle}
                    aria-pressed={isPropertiesOpen}
                    title="Toggle node inspector"
                  >
                    Inspector
                  </button>

                  <button
                    type="button"
                    className="visualization-mode-button"
                    onClick={onToggleFullscreen}
                    aria-label={
                      isFullscreen
                        ? "Exit full-screen visualization"
                        : "Enter full-screen visualization"
                    }
                    title={
                      isFullscreen
                        ? "Exit full screen (Esc)"
                        : "Enter full screen"
                    }
                  >
                    {isFullscreen ? "Exit" : "Expand"}
                  </button>
                </div>
              </div>

              <PathwayGraph
                scene={pathwayScene}
                selectedNodeIdentity={selectedNodeIdentity}
                onNodeSelect={handleGraphNodeSelect}
                themeMode={themeMode}
              />

              <PathwayExplorerPanel
                scene={pathwayScene}
                selectedNodeIdentity={selectedNodeIdentity}
                onNodeSelect={handleNodeSelect}
                isOpen={isExplorerOpen}
                onClose={() => setIsExplorerOpen(false)}
              />
            </>
          ) : (
            <div
              className={`pathway-canvas-drop-target ${
                isCanvasDragOver ? "is-drag-over" : ""
              }`}
              role="region"
              aria-label="SBML file drop target"
              onDragOver={handleCanvasDragOver}
              onDragLeave={handleCanvasDragLeave}
              onDrop={handleCanvasDrop}
            >
              <p>Drop an .xml or .sbml file to open a pathway.</p>
            </div>
          )}
        </div>

        {pathwayScene && (
          <PathwayPropertiesPanel
            scene={pathwayScene}
            selectedNode={selectedNode}
            onNodeSelect={handleNodeSelect}
            isOpen={isPropertiesOpen}
            onClose={() => setIsPropertiesOpen(false)}
          />
        )}
      </div>

      {pathwayScene && (
        <div className="workspace-information" aria-label="Pathway summary">
          <span><code>{pathwayScene.nodes.length}</code> nodes</span>
          <span aria-hidden="true">·</span>
          <span><code>{pathwayScene.edges.length}</code> edges</span>
        </div>
      )}
    </div>
  );
}

export default App;