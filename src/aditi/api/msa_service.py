from __future__ import annotations

from aditi.api.schemas.alignment_requests import MSAImportRequest
from aditi.api.schemas.alignments import MultipleSequenceAlignmentResponse
from aditi.modules.sequence_alignment.msa_service import MSAService


class MSAAPIService:
    """Dependency-injectable API service for MSA imports."""

    def __init__(self, service: MSAService | None = None) -> None:
        if service is not None and not isinstance(service, MSAService):
            raise TypeError(
                "service must be an MSAService instance."
            )
        self._service = service if service is not None else MSAService()

    def import_alignment(
        self,
        request: MSAImportRequest,
    ) -> MultipleSequenceAlignmentResponse:
        if not isinstance(request, MSAImportRequest):
            raise TypeError(
                "request must be an MSAImportRequest instance."
            )
        alignment = self._service.import_alignment(
            source=request.source,
            format=request.format,
            alphabet=request.alphabet,
        )
        return MultipleSequenceAlignmentResponse.from_alignment(alignment)
