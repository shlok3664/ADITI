from aditi.domain.mappings.alignment_structure import (
    AlignmentStructureMapping,
    MappingEntry,
)
from aditi.domain.sequences.alignment.aligned_sequence import AlignedSequence
from aditi.domain.structures.models import Chain


class SequenceStructureMappingService:
    """Map alignment columns to PDB chain residue numbers."""

    def map_sequence(
        self,
        aligned_sequence: AlignedSequence,
        chain: Chain,
        residue_offset: int = 0,
    ) -> AlignmentStructureMapping:
        if not isinstance(aligned_sequence, AlignedSequence):
            raise TypeError("aligned_sequence must be an AlignedSequence.")
        if not isinstance(chain, Chain):
            raise TypeError("chain must be a Chain.")
        if (
            isinstance(residue_offset, bool)
            or not isinstance(residue_offset, int)
        ):
            raise TypeError("Residue offset must be an integer.")

        available_residue_numbers = {
            residue.sequence_number
            for residue in chain.residues
        }
        entries: list[MappingEntry] = []

        for alignment_position, residue in enumerate(aligned_sequence.residues):
            sequence_position = aligned_sequence.original_position_at(
                alignment_position
            )
            if residue == "-":
                entries.append(
                    MappingEntry(
                        alignment_position=alignment_position,
                        sequence_position=None,
                        residue_number=None,
                        chain_identifier=chain.identifier,
                        status="alignment_gap",
                    )
                )
                continue

            residue_number = (
                sequence_position + residue_offset
                if sequence_position is not None
                else None
            )
            if (
                residue_number is not None
                and residue_number in available_residue_numbers
            ):
                entries.append(
                    MappingEntry(
                        alignment_position=alignment_position,
                        sequence_position=sequence_position,
                        residue_number=residue_number,
                        chain_identifier=chain.identifier,
                        status="mapped",
                    )
                )
            else:
                entries.append(
                    MappingEntry(
                        alignment_position=alignment_position,
                        sequence_position=sequence_position,
                        residue_number=residue_number,
                        chain_identifier=chain.identifier,
                        status="missing_residue",
                    )
                )

        return AlignmentStructureMapping(
            sequence_identity=aligned_sequence.sequence_identity,
            chain_identifier=chain.identifier,
            entries=tuple(entries),
        )
