from __future__ import annotations

from dataclasses import dataclass

from aditi.domain.entities.identity import EntityIdentity


@dataclass(frozen=True, slots=True, kw_only=True)
class MappingEntry:
    """One alignment column mapped to an original sequence and structure residue."""

    alignment_position: int
    sequence_position: int | None
    residue_number: int | None
    chain_identifier: str | None
    status: str

    def __post_init__(self) -> None:
        if (
            isinstance(self.alignment_position, bool)
            or not isinstance(self.alignment_position, int)
            or self.alignment_position < 0
        ):
            raise ValueError("Alignment position must be a non-negative integer.")
        if self.sequence_position is not None and (
            isinstance(self.sequence_position, bool)
            or not isinstance(self.sequence_position, int)
            or self.sequence_position < 0
        ):
            raise ValueError("Sequence position must be a non-negative integer.")
        if self.residue_number is not None and (
            isinstance(self.residue_number, bool)
            or not isinstance(self.residue_number, int)
        ):
            raise ValueError("Residue number must be an integer.")
        if self.status not in {"mapped", "alignment_gap", "missing_residue"}:
            raise ValueError("Unsupported mapping status.")


@dataclass(frozen=True, slots=True, kw_only=True)
class AlignmentStructureMapping:
    """Reusable mapping between an aligned sequence and a structure chain."""

    sequence_identity: EntityIdentity
    chain_identifier: str
    entries: tuple[MappingEntry, ...]

    def __post_init__(self) -> None:
        if not isinstance(self.sequence_identity, EntityIdentity):
            raise TypeError("Sequence identity must be an EntityIdentity.")
        if not isinstance(self.chain_identifier, str) or len(
            self.chain_identifier
        ) != 1:
            raise ValueError("Chain identifier must be one character.")
        if not isinstance(self.entries, tuple):
            raise TypeError("Mapping entries must be a tuple.")

    @property
    def mapped_count(self) -> int:
        return sum(entry.status == "mapped" for entry in self.entries)

    @property
    def missing_count(self) -> int:
        return sum(entry.status != "mapped" for entry in self.entries)
