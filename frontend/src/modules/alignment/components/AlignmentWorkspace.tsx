import { useEffect, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

import type {
  AlignmentGapModel,
  AlignmentScoringMethod,
  AlignmentStructureMappingResponse,
  AlignmentType,
  MSAFormat,
  MultipleSequenceAlignmentResponse,
  SequenceAlphabet,
  SequenceAlignmentResponse,
} from "../../../core/types";
import {
  Button,
  Input,
  Select,
  Tabs,
  Toast,
} from "../../../shared/ui/components";
import { alignmentApi } from "../services";

import "./AlignmentWorkspace.css";

type AlignmentTab = "pairwise" | "msa";
type ResidueColorMode = "identity" | "chemistry";

interface ToastMessage {
  variant: "success" | "error";
  title: string;
  message: string;
  retry?: () => void;
}

interface ViewerSequence {
  sequence_identity: string;
  sequence_name: string;
  residues: string;
}

interface LineNumberedTextareaProps {
  id: string;
  className?: string;
  value: string;
  rows: number;
  placeholder: string;
  ariaLabel: string;
  invalid?: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}

interface SequenceEditorProps {
  id: string;
  name: string;
  residues: string;
  alphabet: SequenceAlphabet;
  invalidResidues: string[];
  onNameChange: (value: string) => void;
  onResiduesChange: (value: string) => void;
}

const alignmentTabs = [
  { id: "pairwise", label: "Pairwise" },
  { id: "msa", label: "Multiple alignment" },
];

const PANEL_WIDTH_MIN = 280;
const PANEL_WIDTH_MAX = 520;
const PANEL_WIDTH_DEFAULT = 344;

function getPanelWidth(): number {
  const saved = Number(localStorage.getItem("aditi-alignment-panel-width"));
  if (!Number.isFinite(saved) || saved < PANEL_WIDTH_MIN) {
    return PANEL_WIDTH_DEFAULT;
  }
  return Math.min(saved, PANEL_WIDTH_MAX);
}

function invalidResidues(value: string, alphabet: SequenceAlphabet): string[] {
  const allowedResidues = {
    dna: "ACGTRYSWKMBDHVN",
    rna: "ACGURYSWKMBDHVN",
    protein: "ACDEFGHIKLMNPQRSTVWYBXZJUO*",
  }[alphabet];
  const allowed = new Set(allowedResidues);
  return Array.from(
    new Set(value.toUpperCase().replace(/\s/g, "")),
  ).filter((residue) => !allowed.has(residue));
}

function residueCount(value: string): number {
  return value.replace(/\s/g, "").length;
}

function residueChemistry(
  residue: string,
  alphabet: SequenceAlphabet,
): string | null {
  const symbol = residue.toUpperCase();
  if (alphabet !== "protein") {
    if ("AG".includes(symbol)) return "purine";
    if ("CTU".includes(symbol)) return "pyrimidine";
    return null;
  }
  if ("AVILMFWY".includes(symbol)) return "hydrophobic";
  if ("STNQ".includes(symbol)) return "polar";
  if ("KRH".includes(symbol)) return "positive";
  if ("DE".includes(symbol)) return "negative";
  if ("CGP".includes(symbol)) return "special";
  return null;
}

function residueClass(
  residue: string,
  reference: string | undefined,
  colorMode: ResidueColorMode,
  alphabet: SequenceAlphabet,
): string {
  if (residue === "-") {
    return "alignment-residue alignment-residue--gap";
  }
  if (reference === undefined) {
    return "alignment-residue";
  }
  if (residue.toUpperCase() === reference.toUpperCase()) {
    return "alignment-residue alignment-residue--match";
  }
  if (colorMode === "chemistry") {
    const group = residueChemistry(residue, alphabet);
    if (group && group === residueChemistry(reference, alphabet)) {
      return `alignment-residue alignment-residue--chem-${group}`;
    }
  }
  return "alignment-residue alignment-residue--mismatch";
}

function getConservationScores(sequences: ViewerSequence[]): number[] {
  const length = Math.max(0, ...sequences.map(({ residues }) => residues.length));
  return Array.from({ length }, (_, position) => {
    const counts = new Map<string, number>();
    sequences.forEach(({ residues }) => {
      const residue = residues[position] ?? "-";
      counts.set(residue, (counts.get(residue) ?? 0) + 1);
    });
    const maximum = Math.max(0, ...counts.values());
    return sequences.length ? (maximum / sequences.length) * 100 : 0;
  });
}

function getPairwiseConsensus(sequences: ViewerSequence[]): string {
  if (sequences.length < 2) {
    return sequences[0]?.residues ?? "";
  }
  const [first, second] = sequences;
  return Array.from(first.residues, (residue, index) => {
    const other = second.residues[index] ?? "-";
    if (residue === "-" || other === "-") return "-";
    return residue.toUpperCase() === other.toUpperCase() ? residue : ".";
  }).join("");
}

function formatFasta(sequences: ViewerSequence[]): string {
  return sequences
    .map((sequence) => `>${sequence.sequence_name}\n${sequence.residues}`)
    .join("\n");
}

function downloadText(contents: string, filename: string): void {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function LineNumberedTextarea({
  id,
  className = "",
  value,
  rows,
  placeholder,
  ariaLabel,
  invalid = false,
  describedBy,
  onChange,
}: LineNumberedTextareaProps) {
  const lineNumbersRef = useRef<HTMLDivElement | null>(null);
  const lineCount = Math.max(1, value.split(/\r\n|\r|\n/).length);

  return (
    <div className={`alignment-code-editor ${className}`.trim()}>
      <div
        ref={lineNumbersRef}
        className="alignment-line-numbers"
        aria-hidden="true"
      >
        {Array.from({ length: lineCount }, (_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
      <textarea
        id={id}
        className="alignment-textarea"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (lineNumbersRef.current) {
            lineNumbersRef.current.scrollTop = event.currentTarget.scrollTop;
          }
        }}
        placeholder={placeholder}
        rows={rows}
        spellCheck={false}
        wrap="off"
        aria-label={ariaLabel}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
    </div>
  );
}

function SequenceEditor({
  id,
  name,
  residues,
  alphabet,
  invalidResidues: invalid,
  onNameChange,
  onResiduesChange,
}: SequenceEditorProps) {
  const invalidId = `${id}-invalid`;
  const count = residueCount(residues);

  return (
    <section className="alignment-sequence-editor">
      <div className="alignment-sequence-header">
        <label className="alignment-fasta-header" htmlFor={`${id}-name`}>
          <span aria-hidden="true">&gt;</span>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            aria-label={`${id} FASTA header`}
            spellCheck={false}
          />
        </label>
        <span className="alignment-residue-count">
          {count.toLocaleString()} {alphabet.toUpperCase()}
        </span>
      </div>
      <LineNumberedTextarea
        id={`${id}-residues`}
        value={residues}
        onChange={onResiduesChange}
        rows={5}
        placeholder="Paste sequence"
        ariaLabel={`${id} residues`}
        invalid={invalid.length > 0}
        describedBy={invalid.length ? invalidId : undefined}
      />
      <div className="alignment-editor-foot">
        {invalid.length ? (
          <span className="alignment-validation" id={invalidId} role="alert">
            Invalid: {invalid.join(", ")}
          </span>
        ) : (
          <span>{count.toLocaleString()} residues</span>
        )}
      </div>
    </section>
  );
}

function AlignmentGrid({
  sequences,
  consensus,
  conservationScores,
  colorMode,
  alphabet,
  useConsensusReference = false,
}: {
  sequences: ViewerSequence[];
  consensus: string;
  conservationScores: number[];
  colorMode: ResidueColorMode;
  alphabet: SequenceAlphabet;
  useConsensusReference?: boolean;
}) {
  const length = Math.max(0, ...sequences.map(({ residues }) => residues.length));
  const displaySequences = [
    ...sequences,
    {
      sequence_identity: "consensus",
      sequence_name: "Consensus",
      residues: consensus,
    },
  ];

  return (
    <div className="alignment-grid-scroll" aria-label="Alignment viewer">
      <div className="alignment-grid">
        <div className="alignment-viewer-row alignment-ruler-row">
          <div className="alignment-row-name">Position</div>
          <div
            className="alignment-ruler-data"
            style={{ width: `${length}ch` }}
            aria-label={`Alignment positions, length ${length}`}
          >
            {Array.from({ length }, (_, index) =>
              index === 0 || (index + 1) % 10 === 0 ? (
                <span
                  className="alignment-ruler-mark"
                  key={index}
                  style={{ left: `${index}ch` }}
                >
                  {index + 1}
                </span>
              ) : null,
            )}
          </div>
        </div>

        <div className="alignment-viewer-row alignment-conservation-row">
          <div className="alignment-row-name">Conservation</div>
          <div className="alignment-conservation-data" aria-label="Column conservation">
            {conservationScores.map((score, index) => (
              <span
                className="alignment-conservation-column"
                key={index}
                title={`Position ${index + 1}: ${score.toFixed(0)}% conserved`}
                style={{ height: `${Math.max(1, score * 0.18)}px` }}
              />
            ))}
          </div>
        </div>

        {displaySequences.map((sequence, rowIndex) => {
          const isConsensus = rowIndex === displaySequences.length - 1;
          const reference = isConsensus
            ? undefined
            : useConsensusReference
              ? consensus
              : sequences.length > 1
              ? rowIndex === 0
                ? sequences[1]?.residues
                : sequences[0].residues
              : undefined;

          return (
            <div
              className={`alignment-viewer-row ${
                isConsensus ? "alignment-consensus-row" : ""
              }`}
              key={sequence.sequence_identity}
            >
              <div className="alignment-row-name" title={sequence.sequence_name}>
                {sequence.sequence_name}
              </div>
              <div
                className="alignment-residue-data"
                aria-label={`${sequence.sequence_name} aligned residues`}
              >
                {Array.from(sequence.residues).map((residue, index) => (
                  <span
                    className={
                      isConsensus
                        ? "alignment-residue alignment-residue--consensus"
                        : residueClass(
                            residue,
                            reference?.[index],
                            colorMode,
                            alphabet,
                          )
                    }
                    key={`${index}-${residue}`}
                  >
                    {residue}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <span className="alignment-summary-item">
      {label} <code>{value}</code>
    </span>
  );
}

export function AlignmentWorkspace() {
  const [activeTab, setActiveTab] = useState<AlignmentTab>("pairwise");
  const [colorMode, setColorMode] = useState<ResidueColorMode>("identity");
  const [panelWidth, setPanelWidth] = useState(getPanelWidth);
  const [isInputDrawerOpen, setIsInputDrawerOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const resizeStart = useRef<{ x: number; width: number } | null>(null);

  const [msaFormat, setMsaFormat] = useState<MSAFormat>("fasta");
  const [msaAlphabet, setMsaAlphabet] = useState<SequenceAlphabet>("dna");
  const [msaSource, setMsaSource] = useState("");
  const [msaResult, setMsaResult] =
    useState<MultipleSequenceAlignmentResponse | null>(null);
  const [msaMapping, setMsaMapping] =
    useState<AlignmentStructureMappingResponse | null>(null);
  const [chainIdentifier, setChainIdentifier] = useState("A");
  const [residueOffset, setResidueOffset] = useState(0);
  const [firstName, setFirstName] = useState("Sequence 1");
  const [secondName, setSecondName] = useState("Sequence 2");
  const [firstResidues, setFirstResidues] = useState("");
  const [secondResidues, setSecondResidues] = useState("");
  const [alphabet, setAlphabet] = useState<SequenceAlphabet>("dna");
  const [alignmentType, setAlignmentType] =
    useState<AlignmentType>("global");
  const [scoringMethod, setScoringMethod] =
    useState<AlignmentScoringMethod>("simple");
  const [matchScore, setMatchScore] = useState(2);
  const [mismatchScore, setMismatchScore] = useState(-1);
  const [gapModel, setGapModel] = useState<AlignmentGapModel>("linear");
  const [gapPenalty, setGapPenalty] = useState(-2);
  const [gapOpenPenalty, setGapOpenPenalty] = useState(-3);
  const [gapExtensionPenalty, setGapExtensionPenalty] = useState(-1);
  const [result, setResult] = useState<SequenceAlignmentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loading, setLoading] = useState(false);

  const firstInvalidResidues = invalidResidues(firstResidues, alphabet);
  const secondInvalidResidues = invalidResidues(secondResidues, alphabet);

  useEffect(() => {
    localStorage.setItem("aditi-alignment-panel-width", String(panelWidth));
  }, [panelWidth]);

  useEffect(() => {
    if (activeTab === "pairwise" && result) {
      document.title = `${firstName} ↔ ${secondName} | ADITI`;
    } else if (activeTab === "msa" && msaResult) {
      document.title = `Multiple alignment · ${msaResult.sequence_count} sequences | ADITI`;
    } else {
      document.title = "Sequence Alignment | ADITI";
    }
    return () => {
      document.title = "Sequence Alignment | ADITI";
    };
  }, [activeTab, firstName, secondName, result, msaResult]);

  function showError(message: string, retry?: () => void): void {
    setError(message);
    setToast({
      variant: "error",
      title: "Unable to continue",
      message,
      retry,
    });
  }

  async function handleAlign(): Promise<void> {
    setError(null);
    setToast(null);
    setResult(null);

    if (!firstResidues.trim() || !secondResidues.trim()) {
      showError("Enter both sequences before running the alignment.");
      return;
    }

    if (firstInvalidResidues.length || secondInvalidResidues.length) {
      const invalid = Array.from(
        new Set([...firstInvalidResidues, ...secondInvalidResidues]),
      ).join(", ");
      showError(`Invalid ${alphabet.toUpperCase()} residues: ${invalid}`);
      return;
    }

    if (scoringMethod === "substitution_matrix" && alphabet !== "protein") {
      showError("BLOSUM62 requires protein sequences.");
      return;
    }

    setLoading(true);
    try {
      const response = await alignmentApi.align({
        first_sequence: {
          name: firstName.trim() || "Sequence 1",
          residues: firstResidues.trim(),
          alphabet,
        },
        second_sequence: {
          name: secondName.trim() || "Sequence 2",
          residues: secondResidues.trim(),
          alphabet,
        },
        alignment_type: alignmentType,
        scoring:
          scoringMethod === "substitution_matrix"
            ? {
                method: "substitution_matrix",
                matrix_name: "BLOSUM62",
              }
            : {
                method: "simple",
                match_score: matchScore,
                mismatch_score: mismatchScore,
              },
        gap:
          gapModel === "linear"
            ? {
                model: "linear",
                gap_penalty: gapPenalty,
              }
            : {
                model: "affine",
                gap_open_penalty: gapOpenPenalty,
                gap_extension_penalty: gapExtensionPenalty,
              },
      });

      setResult(response);
      setToast({
        variant: "success",
        title: "Alignment complete",
        message: `${response.alignment_length.toLocaleString()} columns`,
      });
    } catch (caught) {
      showError(
        caught instanceof Error
          ? caught.message
          : "Alignment request failed.",
        () => void handleAlign(),
      );
    } finally {
      setLoading(false);
    }
  }

  function handleReset(): void {
    setFirstResidues("");
    setSecondResidues("");
    setResult(null);
    setError(null);
    setToast(null);
  }

  async function handleMsaImport(): Promise<void> {
    setError(null);
    setToast(null);
    setMsaResult(null);
    setMsaMapping(null);

    if (!msaSource.trim()) {
      showError("Paste an aligned FASTA or CLUSTAL document.");
      return;
    }

    setLoading(true);
    try {
      const response = await alignmentApi.importMsa({
        source: msaSource,
        format: msaFormat,
        alphabet: msaAlphabet,
      });
      setMsaResult(response);
      setToast({
        variant: "success",
        title: "Alignment imported",
        message: `${response.sequence_count} sequences · ${response.alignment_length} columns`,
      });
    } catch (caught) {
      showError(
        caught instanceof Error
          ? caught.message
          : "MSA import failed.",
        () => void handleMsaImport(),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateMapping(): Promise<void> {
    setError(null);
    setToast(null);
    setMsaMapping(null);
    if (!msaResult?.aligned_sequences.length) {
      showError("Import an MSA before mapping residues.");
      return;
    }

    const sequence = msaResult.aligned_sequences[0];
    setLoading(true);
    try {
      const residueNumbers = Array.from(
        { length: sequence.residues.replace(/-/g, "").length },
        (_, index) => index + residueOffset + 1,
      );
      const response = await alignmentApi.mapStructure({
        aligned_residues: sequence.residues,
        position_mapping: sequence.position_mapping,
        chain_identifier: chainIdentifier,
        residue_numbers: residueNumbers,
        residue_offset: residueOffset,
      });
      setMsaMapping(response);
      setToast({
        variant: "success",
        title: "Mapping complete",
        message: `${response.mapped_count} residues mapped`,
      });
    } catch (caught) {
      showError(
        caught instanceof Error
          ? caught.message
          : "Structure mapping failed.",
        () => void handleCreateMapping(),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(contents: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(contents);
      setToast({
        variant: "success",
        title: "Copied",
        message: "FASTA copied to clipboard.",
      });
    } catch (caught) {
      showError(
        caught instanceof Error
          ? `Could not copy to clipboard: ${caught.message}`
          : "Could not copy to clipboard. Check browser permissions.",
        () => void handleCopy(contents),
      );
    }
  }

  function handlePanelPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (window.innerWidth <= 1024) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeStart.current = { x: event.clientX, width: panelWidth };
  }

  function handlePanelPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (!resizeStart.current) return;
    const nextWidth = resizeStart.current.width + event.clientX - resizeStart.current.x;
    setPanelWidth(Math.min(PANEL_WIDTH_MAX, Math.max(PANEL_WIDTH_MIN, nextWidth)));
  }

  function handlePanelPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeStart.current = null;
  }

  function handlePanelResizeKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
  ): void {
    const step = event.shiftKey ? 32 : 12;
    let nextWidth: number | null = null;
    if (event.key === "ArrowLeft") nextWidth = panelWidth - step;
    if (event.key === "ArrowRight") nextWidth = panelWidth + step;
    if (event.key === "Home") nextWidth = PANEL_WIDTH_MIN;
    if (event.key === "End") nextWidth = PANEL_WIDTH_MAX;
    if (nextWidth !== null) {
      event.preventDefault();
      setPanelWidth(Math.min(PANEL_WIDTH_MAX, Math.max(PANEL_WIDTH_MIN, nextWidth)));
    }
  }

  function handleWorkspaceKeyDown(
    event: ReactKeyboardEvent<HTMLElement>,
  ): void {
    if (event.key === "Escape" && isInputDrawerOpen) {
      setIsInputDrawerOpen(false);
    }
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key === "Enter" &&
      !loading
    ) {
      event.preventDefault();
      if (activeTab === "pairwise") {
        void handleAlign();
      } else {
        void handleMsaImport();
      }
    }
  }

  const pairwiseSequences = result?.aligned_sequences ?? [];
  const msaSequences = msaResult?.aligned_sequences ?? [];
  const visibleFasta =
    activeTab === "pairwise"
      ? formatFasta(pairwiseSequences)
      : formatFasta(msaSequences);
  const visibleConservation =
    activeTab === "pairwise"
      ? getConservationScores(pairwiseSequences)
      : msaResult?.conservation_scores ?? [];
  const visibleConsensus =
    activeTab === "pairwise"
      ? getPairwiseConsensus(pairwiseSequences)
      : msaResult?.consensus ?? "";
  return (
    <section
      className="alignment-workspace"
      onKeyDownCapture={handleWorkspaceKeyDown}
    >
      <div className="alignment-mode-toolbar">
        <Button
          type="button"
          variant="secondary"
          className="alignment-input-toggle"
          aria-expanded={isInputDrawerOpen}
          onClick={() => setIsInputDrawerOpen((open) => !open)}
        >
          Inputs
        </Button>
        <Tabs
          items={alignmentTabs}
          activeId={activeTab}
          idPrefix="alignment-mode"
          onChange={(id) => {
            setActiveTab(id as AlignmentTab);
            setError(null);
            setToast(null);
          }}
        />
        <div className="alignment-view-controls">
          <span>Colour</span>
          <div className="alignment-colour-switch" role="group" aria-label="Residue colouring">
            <button
              type="button"
              aria-pressed={colorMode === "identity"}
              className={colorMode === "identity" ? "selected" : ""}
              onClick={() => setColorMode("identity")}
            >
              Identity
            </button>
            <button
              type="button"
              aria-pressed={colorMode === "chemistry"}
              className={colorMode === "chemistry" ? "selected" : ""}
              onClick={() => setColorMode("chemistry")}
            >
              Chemistry
            </button>
          </div>
        </div>
      </div>

      <div
        className="alignment-workbench"
        style={{
          gridTemplateColumns: `minmax(${PANEL_WIDTH_MIN}px, ${panelWidth}px) 5px minmax(0, 1fr)`,
        }}
      >
        <aside
          className={`alignment-input-panel ${
            isInputDrawerOpen ? "is-open" : ""
          }`}
          aria-label={activeTab === "pairwise" ? "Sequence inputs" : "MSA import"}
        >
          <div className="alignment-panel-heading">
            <h2>{activeTab === "pairwise" ? "Pairwise input" : "Import alignment"}</h2>
            <Button
              type="button"
              variant="ghost"
              className="alignment-drawer-close"
              aria-label="Close inputs"
              onClick={() => setIsInputDrawerOpen(false)}
            >
              ×
            </Button>
          </div>

          <div className="alignment-panel-scroll">
            {activeTab === "pairwise" ? (
              <>
                <SequenceEditor
                  id="sequence-1"
                  name={firstName}
                  residues={firstResidues}
                  alphabet={alphabet}
                  invalidResidues={firstInvalidResidues}
                  onNameChange={setFirstName}
                  onResiduesChange={(value) => {
                    setFirstResidues(value);
                    setError(null);
                  }}
                />
                <SequenceEditor
                  id="sequence-2"
                  name={secondName}
                  residues={secondResidues}
                  alphabet={alphabet}
                  invalidResidues={secondInvalidResidues}
                  onNameChange={setSecondName}
                  onResiduesChange={(value) => {
                    setSecondResidues(value);
                    setError(null);
                  }}
                />

                <div className="alignment-settings">
                  <div className="alignment-settings-grid">
                    <Select
                      id="sequence-alphabet"
                      label="Alphabet"
                      value={alphabet}
                      onChange={(event) => {
                        setAlphabet(event.target.value as SequenceAlphabet);
                        setError(null);
                      }}
                    >
                      <option value="dna">DNA</option>
                      <option value="rna">RNA</option>
                      <option value="protein">Protein</option>
                    </Select>
                    <Select
                      id="scoring-method"
                      label="Scoring"
                      value={scoringMethod}
                      onChange={(event) =>
                        setScoringMethod(
                          event.target.value as AlignmentScoringMethod,
                        )
                      }
                    >
                      <option value="simple">Match / mismatch</option>
                      <option
                        value="substitution_matrix"
                        disabled={alphabet !== "protein"}
                      >
                        BLOSUM62
                      </option>
                    </Select>
                  </div>

                  <details
                    className="alignment-advanced"
                    open={advancedOpen}
                    onToggle={(event) =>
                      setAdvancedOpen(event.currentTarget.open)
                    }
                  >
                    <summary>Advanced settings</summary>
                    <div className="alignment-settings-grid">
                      <Select
                        id="alignment-type"
                        label="Method"
                        value={alignmentType}
                        onChange={(event) =>
                          setAlignmentType(event.target.value as AlignmentType)
                        }
                      >
                        <option value="global">Global</option>
                        <option value="local">Local</option>
                      </Select>
                      <Select
                        id="gap-model"
                        label="Gap model"
                        value={gapModel}
                        onChange={(event) =>
                          setGapModel(event.target.value as AlignmentGapModel)
                        }
                      >
                        <option value="linear">Linear</option>
                        <option value="affine">Affine</option>
                      </Select>
                      {scoringMethod === "simple" && (
                        <>
                          <Input
                            id="match-score"
                            label="Match"
                            type="number"
                            value={matchScore}
                            onChange={(event) =>
                              setMatchScore(Number(event.target.value))
                            }
                          />
                          <Input
                            id="mismatch-score"
                            label="Mismatch"
                            type="number"
                            value={mismatchScore}
                            onChange={(event) =>
                              setMismatchScore(Number(event.target.value))
                            }
                          />
                        </>
                      )}
                      {gapModel === "linear" ? (
                        <Input
                          id="gap-penalty"
                          label="Gap penalty"
                          type="number"
                          value={gapPenalty}
                          onChange={(event) =>
                            setGapPenalty(Number(event.target.value))
                          }
                        />
                      ) : (
                        <>
                          <Input
                            id="gap-open"
                            label="Gap open"
                            type="number"
                            value={gapOpenPenalty}
                            onChange={(event) =>
                              setGapOpenPenalty(Number(event.target.value))
                            }
                          />
                          <Input
                            id="gap-extension"
                            label="Gap extension"
                            type="number"
                            value={gapExtensionPenalty}
                            onChange={(event) =>
                              setGapExtensionPenalty(Number(event.target.value))
                            }
                          />
                        </>
                      )}
                    </div>
                  </details>
                </div>
              </>
            ) : (
              <>
                <div className="alignment-settings-grid">
                  <Select
                    id="msa-format"
                    label="Format"
                    value={msaFormat}
                    onChange={(event) =>
                      setMsaFormat(event.target.value as MSAFormat)
                    }
                  >
                    <option value="fasta">Aligned FASTA</option>
                    <option value="clustal">CLUSTAL</option>
                  </Select>
                  <Select
                    id="msa-alphabet"
                    label="Alphabet"
                    value={msaAlphabet}
                    onChange={(event) =>
                      setMsaAlphabet(event.target.value as SequenceAlphabet)
                    }
                  >
                    <option value="dna">DNA</option>
                    <option value="rna">RNA</option>
                    <option value="protein">Protein</option>
                  </Select>
                </div>
                <label className="sr-only" htmlFor="msa-source">
                  Aligned FASTA or CLUSTAL input
                </label>
                <LineNumberedTextarea
                  id="msa-source"
                  className="alignment-msa-editor"
                  value={msaSource}
                  onChange={(value) => {
                    setMsaSource(value);
                    setError(null);
                  }}
                  placeholder=">sequence_1&#10;ACGT..."
                  rows={12}
                  ariaLabel="Aligned FASTA or CLUSTAL input"
                />
                <p className="alignment-editor-foot">
                  {msaSource.trim()
                    ? `${msaSource.trim().split(/\s+/).length.toLocaleString()} tokens`
                    : "Paste aligned rows"}
                </p>
                {msaResult && (
                  <section className="alignment-map-controls">
                    <h3>Structure mapping</h3>
                    <div className="alignment-settings-grid">
                      <Input
                        id="mapping-chain"
                        label="Chain"
                        value={chainIdentifier}
                        maxLength={1}
                        onChange={(event) =>
                          setChainIdentifier(event.target.value.toUpperCase())
                        }
                      />
                      <Input
                        id="mapping-offset"
                        label="Residue offset"
                        type="number"
                        value={residueOffset}
                        onChange={(event) =>
                          setResidueOffset(Number(event.target.value))
                        }
                      />
                    </div>
                    {msaMapping && (
                      <p className="alignment-mapping-status">
                        {msaMapping.mapped_count} mapped · {msaMapping.missing_count} unavailable
                      </p>
                    )}
                  </section>
                )}
              </>
            )}
            {error && (
              <p className="alignment-panel-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <footer className="alignment-panel-footer">
            {activeTab === "pairwise" ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  className="alignment-run-button"
                  loading={loading}
                  title="Run alignment · Ctrl+Enter"
                  onClick={() => void handleAlign()}
                >
                  Run alignment <kbd>Ctrl ↵</kbd>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading}
                  onClick={handleReset}
                >
                  Reset
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  className="alignment-run-button"
                  loading={loading}
                  onClick={() => void handleMsaImport()}
                >
                  Import alignment <kbd>Ctrl ↵</kbd>
                </Button>
                {msaResult && (
                  <Button
                    type="button"
                    variant="secondary"
                    loading={loading}
                    onClick={() => void handleCreateMapping()}
                  >
                    Map
                  </Button>
                )}
              </>
            )}
          </footer>
        </aside>

        <div
          className="alignment-resize-handle"
          role="separator"
          aria-label="Resize input panel"
          aria-orientation="vertical"
          aria-valuemin={PANEL_WIDTH_MIN}
          aria-valuemax={PANEL_WIDTH_MAX}
          aria-valuenow={panelWidth}
          tabIndex={0}
          onPointerDown={handlePanelPointerDown}
          onPointerMove={handlePanelPointerMove}
          onPointerUp={handlePanelPointerUp}
          onPointerCancel={handlePanelPointerUp}
          onKeyDown={handlePanelResizeKeyDown}
        />

        <main className="alignment-viewer-panel" aria-live="polite">
          {loading && <div className="alignment-progress" role="status" />}
          {toast && (
            <div className="alignment-feedback">
              <Toast
                variant={toast.variant}
                title={toast.title}
                actions={
                  toast.retry && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={toast.retry}
                    >
                      Retry
                    </Button>
                  )
                }
                onDismiss={() => setToast(null)}
              >
                {toast.message}
              </Toast>
            </div>
          )}

          {activeTab === "pairwise" ? (
            result ? (
              <>
                <div className="alignment-summary" aria-label="Alignment summary">
                  <SummaryItem label="Score" value={result.score.score} />
                  <span aria-hidden="true">·</span>
                  <SummaryItem
                    label="Identity"
                    value={`${result.identity_percentage.toFixed(1)}%`}
                  />
                  <span aria-hidden="true">·</span>
                  <SummaryItem label="Gaps" value={result.gap_count} />
                  <span aria-hidden="true">·</span>
                  <SummaryItem label="Length" value={result.alignment_length} />
                  <div className="alignment-result-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => void handleCopy(visibleFasta)}
                    >
                      Copy
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        downloadText(visibleFasta, "pairwise-alignment.fasta")
                      }
                    >
                      Export
                    </Button>
                  </div>
                </div>
                <AlignmentGrid
                  sequences={pairwiseSequences}
                  consensus={visibleConsensus}
                  conservationScores={visibleConservation}
                  colorMode={colorMode}
                  alphabet={alphabet}
                />
              </>
            ) : (
              <p className="alignment-empty-line">
                {loading
                  ? "Calculating alignment…"
                  : "No alignment yet. Paste two sequences and press Ctrl+Enter."}
              </p>
            )
          ) : msaResult ? (
            <>
              <div className="alignment-summary" aria-label="Multiple alignment summary">
                <SummaryItem label="Sequences" value={msaResult.sequence_count} />
                <span aria-hidden="true">·</span>
                <SummaryItem label="Gaps" value={msaResult.gap_count} />
                <span aria-hidden="true">·</span>
                <SummaryItem label="Length" value={msaResult.alignment_length} />
                <div className="alignment-result-actions">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void handleCopy(visibleFasta)}
                  >
                    Copy
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      downloadText(visibleFasta, "multiple-alignment.fasta")
                    }
                  >
                    Export
                  </Button>
                </div>
              </div>
              <AlignmentGrid
                sequences={msaSequences}
                consensus={msaResult.consensus}
                conservationScores={msaResult.conservation_scores}
                colorMode={colorMode}
                alphabet={msaAlphabet}
                useConsensusReference
              />
              {msaMapping && (
                <div className="alignment-mapping-results">
                  {msaMapping.entries
                    .filter((entry) => entry.status === "mapped")
                    .map((entry) => (
                      <button
                        type="button"
                        className="alignment-residue-link"
                        key={entry.alignment_position}
                        onClick={() => {
                          if (
                            entry.chain_identifier === null ||
                            entry.residue_number === null
                          ) {
                            return;
                          }
                          window.dispatchEvent(
                            new CustomEvent("aditi:structure-residue-selected", {
                              detail: {
                                chainIdentifier: entry.chain_identifier,
                                residueNumber: entry.residue_number,
                              },
                            }),
                          );
                        }}
                      >
                        {entry.alignment_position + 1} → {entry.chain_identifier}
                        :{entry.residue_number}
                      </button>
                    ))}
                </div>
              )}
            </>
          ) : (
            <p className="alignment-empty-line">
              {loading
                ? "Importing alignment…"
                : "No alignment loaded. Paste an aligned FASTA or CLUSTAL file."}
            </p>
          )}
        </main>
      </div>

      {isInputDrawerOpen && (
        <button
          type="button"
          className="alignment-drawer-backdrop"
          aria-label="Close input panel"
          onClick={() => setIsInputDrawerOpen(false)}
        />
      )}
    </section>
  );
}
