import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useState,
} from "react";

import { ApiError } from "../../../core/api";
import type {
  PathwayLayoutId,
  PathwaySceneResponse,
} from "../../../core/types";
import {
  Button,
  Dropzone,
  Select,
  Toast,
} from "../../../shared/ui/components";
import { pathwayApi } from "../services";

import "./SBMLImportPanel.css";

interface SBMLImportPanelProps {
  availableLayouts: string[];
  onImported: (scene: PathwaySceneResponse, fileName: string) => void;
}

export interface SBMLImportPanelHandle {
  selectDroppedFile: (file: File) => void;
}

type ImportStatus = "idle" | "loading" | "success" | "error";

const SUPPORTED_LAYOUTS: PathwayLayoutId[] = [
  "hierarchical",
  "force-directed",
];

function isSupportedLayout(value: string): value is PathwayLayoutId {
  return SUPPORTED_LAYOUTS.includes(value as PathwayLayoutId);
}

function isSupportedSbmlFile(file: File): boolean {
  const acceptedTypes = [
    "application/sbml+xml",
    "application/xml",
    "text/xml",
  ];

  return (
    /\.(xml|sbml)$/i.test(file.name) ||
    acceptedTypes.includes(file.type.toLowerCase())
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 422) {
      return `Invalid SBML document: ${error.message}`;
    }

    if (error.status === 400) {
      return `Invalid visualization request: ${error.message}`;
    }

    if (error.isNetworkError) {
      return "Unable to reach the Aditi backend. Check that the Python API server is running.";
    }

    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred while importing the SBML document.";
}

export const SBMLImportPanel = forwardRef<
  SBMLImportPanelHandle,
  SBMLImportPanelProps
>(function SBMLImportPanel({ availableLayouts, onImported }, ref) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [layoutId, setLayoutId] =
    useState<PathwayLayoutId>("hierarchical");
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const supportedLayouts = availableLayouts.filter(isSupportedLayout);
  const effectiveLayout = supportedLayouts.includes(layoutId)
    ? layoutId
    : supportedLayouts[0] ?? "hierarchical";

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    setErrorMessage(null);
    setSuccessMessage(null);
    setStatus("idle");
  }, []);

  const handleFileRejected = useCallback(() => {
    setSelectedFile(null);
    setErrorMessage("Choose an XML or SBML document.");
    setSuccessMessage(null);
    setStatus("error");
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      selectDroppedFile(file) {
        if (isSupportedSbmlFile(file)) {
          handleFileSelect(file);
        } else {
          handleFileRejected();
        }
      },
    }),
    [handleFileRejected, handleFileSelect],
  );

  function handleRemoveFile() {
    setSelectedFile(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setStatus("idle");
  }

  async function handleImport(): Promise<void> {
    if (!selectedFile || status === "loading") {
      return;
    }

    if (supportedLayouts.length === 0) {
      setErrorMessage(
        "No supported pathway layouts are currently available from the backend.",
      );
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const scene = await pathwayApi.importSBML(selectedFile, effectiveLayout);
      onImported(scene, selectedFile.name);
      setStatus("success");
      setSuccessMessage(`Successfully imported ${selectedFile.name}.`);
    } catch (error) {
      setStatus("error");
      setErrorMessage(getErrorMessage(error));
    }
  }

  return (
    <section className="sbml-import-panel" aria-label="Pathway import">
      <div className="sbml-toolbar-row">
        <div className="sbml-file-control">
          <Dropzone
            accept=".xml,.sbml,application/sbml+xml,application/xml,text/xml"
            file={selectedFile}
            onFileSelect={handleFileSelect}
            onFileRejected={handleFileRejected}
            onRemove={handleRemoveFile}
            disabled={status === "loading"}
            label="Open SBML file"
            description="Choose an XML or SBML document"
            buttonLabel="Open SBML…"
          />
        </div>

        <div className="sbml-layout">
          <Select
            id="sbml-layout"
            label="Layout"
            value={effectiveLayout}
            onChange={(event) => {
              if (isSupportedLayout(event.target.value)) {
                setLayoutId(event.target.value);
              }
            }}
            disabled={status === "loading" || supportedLayouts.length === 0}
          >
            {supportedLayouts.map((layout) => (
              <option key={layout} value={layout}>
                {layout === "hierarchical" ? "Hierarchical" : "Force directed"}
              </option>
            ))}
          </Select>
        </div>

        <Button
          type="button"
          variant="primary"
          className="sbml-import-button"
          loading={status === "loading"}
          onClick={() => void handleImport()}
          disabled={!selectedFile || supportedLayouts.length === 0}
        >
          Import pathway
        </Button>

        <a
          className="sbml-sample-link"
          href="https://www.ebi.ac.uk/biomodels/BIOMD0000000575"
          target="_blank"
          rel="noreferrer"
        >
          Sample file
        </a>
      </div>

      {status === "error" && errorMessage && (
        <div className="sbml-feedback">
          <Toast
            variant="error"
            title="Import failed"
            onDismiss={() => setErrorMessage(null)}
          >
            {errorMessage}
          </Toast>
          {selectedFile && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleImport()}
            >
              Retry import
            </Button>
          )}
        </div>
      )}

      {status === "success" && successMessage && (
        <Toast
          variant="success"
          title="Import successful"
          onDismiss={() => setSuccessMessage(null)}
        >
          {successMessage}
        </Toast>
      )}
    </section>
  );
});
