import { getApiUrl } from "../../../core/config/api";
import { httpClient } from "../../../core/api/http-client";

import type {
  PDBSourceResponse,
  ProteinStructureSummary,
} from "../../../core/types/structure";

export class StructureApi {
  async importPdb(source: string): Promise<ProteinStructureSummary> {
    return httpClient.request<ProteinStructureSummary>(
      getApiUrl("/structures/import/pdb"),
      {
        method: "POST",
        headers: {
          "Content-Type": "chemical/x-pdb",
        },
        body: source,
        timeoutMs: 120_000,
      },
    );
  }

  async fetchRcsbSource(pdbId: string): Promise<PDBSourceResponse> {
    return httpClient.request<PDBSourceResponse>(
      getApiUrl(`/structures/rcsb/${encodeURIComponent(pdbId)}/source`),
      { timeoutMs: 120_000 },
    );
  }
}

export const structureApi = new StructureApi();
