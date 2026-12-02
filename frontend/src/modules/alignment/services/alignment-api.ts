
import { getApiUrl } from "../../../core/config/api";
import { httpClient } from "../../../core/api/http-client";

import type {
  AlignmentStructureMappingRequest,
  AlignmentStructureMappingResponse,
  MSAImportRequest,
  MultipleSequenceAlignmentResponse,
  SequenceAlignmentRequest,
  SequenceAlignmentResponse,
} from "../../../core/types";

export class AlignmentApi {
  async mapStructure(
    request: AlignmentStructureMappingRequest,
    signal?: AbortSignal,
  ): Promise<AlignmentStructureMappingResponse> {
    return httpClient.request<AlignmentStructureMappingResponse>(
      getApiUrl("/synchronization/map"),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
        signal,
        timeoutMs: 120_000,
      },
    );
  }

  async importMsa(
    request: MSAImportRequest,
    signal?: AbortSignal,
  ): Promise<MultipleSequenceAlignmentResponse> {
    return httpClient.request<MultipleSequenceAlignmentResponse>(
      getApiUrl("/alignments/msa/import"),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
        signal,
        timeoutMs: 120_000,
      },
    );
  }

  /**
   * Submit two biological sequences for pairwise alignment.
   */
  async align(
    request: SequenceAlignmentRequest,
    signal?: AbortSignal,
  ): Promise<SequenceAlignmentResponse> {
    return httpClient.request<SequenceAlignmentResponse>(
      getApiUrl("/alignments/pairwise"),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
        signal,
        timeoutMs: 120_000,
      },
    );
  }
}

export const alignmentApi = new AlignmentApi();
