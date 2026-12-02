from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from aditi.domain.mappings.alignment_structure import AlignmentStructureMapping


class MappingEntrySchema(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    alignment_position: int = Field(ge=0)
    sequence_position: int | None = Field(default=None, ge=0)
    residue_number: int | None = None
    chain_identifier: str | None = Field(default=None, max_length=1)
    status: str


class AlignmentStructureMappingResponse(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sequence_identity: str
    chain_identifier: str = Field(min_length=1, max_length=1)
    entries: tuple[MappingEntrySchema, ...]
    mapped_count: int = Field(ge=0)
    missing_count: int = Field(ge=0)

    @classmethod
    def from_mapping(
        cls,
        mapping: AlignmentStructureMapping,
    ) -> AlignmentStructureMappingResponse:
        return cls(
            sequence_identity=str(mapping.sequence_identity),
            chain_identifier=mapping.chain_identifier,
            entries=tuple(
                MappingEntrySchema(
                    alignment_position=entry.alignment_position,
                    sequence_position=entry.sequence_position,
                    residue_number=entry.residue_number,
                    chain_identifier=entry.chain_identifier,
                    status=entry.status,
                )
                for entry in mapping.entries
            ),
            mapped_count=mapping.mapped_count,
            missing_count=mapping.missing_count,
        )

