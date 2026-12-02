from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

from aditi.domain.sequences.alignment.aligned_sequence import AlignedSequence


@dataclass(frozen=True, slots=True, kw_only=True)
class MultipleSequenceAlignment:
    """An imported or computed alignment containing three or more sequences."""

    aligned_sequences: tuple[AlignedSequence, ...]
    alignment_length: int
    consensus: str
    conservation_scores: tuple[float, ...]

    def __post_init__(self) -> None:
        if (
            not isinstance(self.aligned_sequences, tuple)
            or len(self.aligned_sequences) < 2
        ):
            raise ValueError(
                "A multiple sequence alignment requires at least two sequences."
            )

        if (
            isinstance(self.alignment_length, bool)
            or not isinstance(self.alignment_length, int)
            or self.alignment_length < 1
        ):
            raise ValueError(
                "Alignment length must be a positive integer."
            )

        if not isinstance(self.consensus, str):
            raise TypeError(
                "Consensus must be a string."
            )

        if len(self.consensus) != self.alignment_length:
            raise ValueError(
                "Consensus length must match alignment length."
            )

        if (
            not isinstance(self.conservation_scores, tuple)
            or len(self.conservation_scores) != self.alignment_length
        ):
            raise ValueError(
                "Conservation scores must contain one value per alignment column."
            )

        for score in self.conservation_scores:
            if (
                isinstance(score, bool)
                or not isinstance(score, (int, float))
                or not 0 <= score <= 100
            ):
                raise ValueError(
                    "Conservation scores must be between 0 and 100."
                )

        for sequence in self.aligned_sequences:
            if not isinstance(sequence, AlignedSequence):
                raise TypeError(
                    "Aligned sequences must use AlignedSequence instances."
                )
            if sequence.aligned_length != self.alignment_length:
                raise ValueError(
                    "Every sequence must have the alignment length."
                )

    @classmethod
    def from_aligned_sequences(
        cls,
        aligned_sequences: tuple[AlignedSequence, ...],
    ) -> MultipleSequenceAlignment:
        """Build consensus and conservation metadata from aligned sequences."""
        if not aligned_sequences:
            raise ValueError(
                "At least one aligned sequence is required."
            )

        alignment_length = aligned_sequences[0].aligned_length
        consensus_symbols: list[str] = []
        conservation_scores: list[float] = []

        for position in range(alignment_length):
            residues = [
                sequence.residues[position]
                for sequence in aligned_sequences
            ]
            non_gaps = [
                residue
                for residue in residues
                if residue != "-"
            ]

            if not non_gaps:
                consensus_symbols.append("-")
                conservation_scores.append(0.0)
                continue

            counts = Counter(non_gaps)
            highest_count = max(counts.values())
            consensus_symbols.append(
                min(
                    residue
                    for residue, count in counts.items()
                    if count == highest_count
                )
            )
            conservation_scores.append(
                round(highest_count * 100 / len(non_gaps), 2)
            )

        return cls(
            aligned_sequences=aligned_sequences,
            alignment_length=alignment_length,
            consensus="".join(consensus_symbols),
            conservation_scores=tuple(conservation_scores),
        )

    @property
    def sequence_count(self) -> int:
        return len(self.aligned_sequences)

    @property
    def gap_count(self) -> int:
        return sum(sequence.gap_count for sequence in self.aligned_sequences)
