from pydantic import BaseModel, ConfigDict, Field

from aditi.api.schemas.mappings import AlignmentStructureMappingResponse
from aditi.domain.entities.identity import EntityIdentity
from aditi.domain.sequences.alignment.aligned_sequence import AlignedSequence
from aditi.domain.structures.models import Chain, ProteinResidue
from aditi.modules.mapping.sequence_structure import SequenceStructureMappingService


class AlignmentStructureMappingRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    aligned_residues: str = Field(min_length=1)
    position_mapping: tuple[int | None, ...]
    chain_identifier: str = Field(min_length=1, max_length=1)
    residue_numbers: tuple[int, ...]
    residue_offset: int = 0


class SynchronizationAPIService:
    def __init__(
        self,
        mapping_service: SequenceStructureMappingService | None = None,
    ) -> None:
        self._mapping_service = (
            mapping_service
            if mapping_service is not None
            else SequenceStructureMappingService()
        )

    def map(
        self,
        request: AlignmentStructureMappingRequest,
    ) -> AlignmentStructureMappingResponse:
        if not isinstance(request, AlignmentStructureMappingRequest):
            raise TypeError("request must be an alignment mapping request.")

        aligned_sequence = AlignedSequence(
            sequence_identity=EntityIdentity.generate(),
            residues=request.aligned_residues.upper(),
            position_mapping=request.position_mapping,
        )
        chain = Chain(
            identifier=request.chain_identifier,
            residues=tuple(
                ProteinResidue(
                    name="X",
                    sequence_number=residue_number,
                )
                for residue_number in request.residue_numbers
            ),
        )
        mapping = self._mapping_service.map_sequence(
            aligned_sequence=aligned_sequence,
            chain=chain,
            residue_offset=request.residue_offset,
        )
        return AlignmentStructureMappingResponse.from_mapping(mapping)
