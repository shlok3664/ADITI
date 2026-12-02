from __future__ import annotations

from aditi.data.parsers.msa import MSAFormat, MSAParser
from aditi.domain.entities.identity import EntityIdentity
from aditi.domain.sequences.alignment.aligned_sequence import AlignedSequence
from aditi.domain.sequences.alignment.multiple_sequence_alignment import (
    MultipleSequenceAlignment,
)
from aditi.domain.sequences.alphabet import SequenceAlphabet
from aditi.domain.sequences.biological_sequence import BiologicalSequence


class MSAService:
    """Import aligned MSA documents and produce MSA domain models."""

    def __init__(self, parser: MSAParser | None = None) -> None:
        if parser is not None and not isinstance(parser, MSAParser):
            raise TypeError(
                "parser must be an MSAParser instance."
            )
        self._parser = parser if parser is not None else MSAParser()

    def import_alignment(
        self,
        source: str | bytes,
        format: MSAFormat,
        alphabet: SequenceAlphabet,
    ) -> MultipleSequenceAlignment:
        if not isinstance(alphabet, SequenceAlphabet):
            raise TypeError(
                "alphabet must be a SequenceAlphabet instance."
            )

        records = self._parser.parse(source, format)
        aligned_sequences: list[AlignedSequence] = []

        for record in records:
            ungapped = record.residues.replace("-", "")
            BiologicalSequence(
                name=record.name,
                residues=ungapped,
                alphabet=alphabet,
                description=record.description,
            )

            position_mapping: list[int | None] = []
            residue_position = 0
            for residue in record.residues:
                if residue == "-":
                    position_mapping.append(None)
                else:
                    position_mapping.append(residue_position)
                    residue_position += 1

            aligned_sequences.append(
                AlignedSequence(
                    sequence_identity=EntityIdentity.generate(),
                    residues=record.residues,
                    position_mapping=tuple(position_mapping),
                    name=record.name,
                )
            )

        return MultipleSequenceAlignment.from_aligned_sequences(
            tuple(aligned_sequences)
        )
