from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal


class MSAParseError(ValueError):
    """Raised when an MSA document cannot be parsed."""


MSAFormat = Literal["fasta", "clustal"]


@dataclass(frozen=True, slots=True)
class ParsedMSARecord:
    """A sequence record extracted from an aligned FASTA or CLUSTAL document."""

    name: str
    residues: str
    description: str | None = None


class MSAParser:
    """Parse aligned FASTA and CLUSTALW text into normalized records."""

    @staticmethod
    def _decode(source: str | bytes) -> str:
        if not isinstance(source, (str, bytes)):
            raise TypeError(
                "MSA source must be a string or bytes."
            )
        if isinstance(source, bytes):
            try:
                return source.decode("utf-8")
            except UnicodeDecodeError as error:
                raise MSAParseError(
                    "MSA document must contain valid UTF-8 text."
                ) from error
        return source

    @staticmethod
    def _normalize_records(
        records: list[ParsedMSARecord],
    ) -> tuple[ParsedMSARecord, ...]:
        if len(records) < 2:
            raise MSAParseError(
                "An MSA document must contain at least two sequences."
            )

        names = [record.name for record in records]
        if len(names) != len(set(names)):
            raise MSAParseError(
                "MSA document contains duplicate sequence names."
            )

        alignment_length = len(records[0].residues)
        if alignment_length < 1:
            raise MSAParseError(
                "MSA sequences cannot be empty."
            )

        for record in records:
            if len(record.residues) != alignment_length:
                raise MSAParseError(
                    "All MSA sequences must have the same alignment length."
                )

        return tuple(records)

    def parse(
        self,
        source: str | bytes,
        format: MSAFormat,
    ) -> tuple[ParsedMSARecord, ...]:
        if format not in {"fasta", "clustal"}:
            raise MSAParseError(
                f"Unsupported MSA format: {format}."
            )

        text = self._decode(source)
        if not text.strip():
            raise MSAParseError(
                "MSA document cannot be empty."
            )

        if format == "fasta":
            return self._parse_fasta(text)
        return self._parse_clustal(text)

    def _parse_fasta(
        self,
        text: str,
    ) -> tuple[ParsedMSARecord, ...]:
        records: list[ParsedMSARecord] = []
        current_name: str | None = None
        current_description: str | None = None
        fragments: list[str] = []

        def finish() -> None:
            if current_name is None:
                return
            residues = "".join(fragments).upper().replace(".", "-")
            if not residues:
                raise MSAParseError(
                    f"MSA record '{current_name}' has no residues."
                )
            records.append(
                ParsedMSARecord(
                    name=current_name,
                    residues=residues,
                    description=current_description,
                )
            )

        for line_number, raw_line in enumerate(text.splitlines(), start=1):
            line = raw_line.strip()
            if not line:
                continue
            if line.startswith(">"):
                finish()
                header = line[1:].strip()
                if not header:
                    raise MSAParseError(
                        f"FASTA header on line {line_number} is empty."
                    )
                parts = header.split(maxsplit=1)
                current_name = parts[0]
                current_description = parts[1] if len(parts) > 1 else None
                fragments = []
                continue
            if current_name is None:
                raise MSAParseError(
                    f"Sequence data encountered before the first FASTA header "
                    f"on line {line_number}."
                )
            fragments.append("".join(line.split()))

        finish()
        return self._normalize_records(records)

    def _parse_clustal(
        self,
        text: str,
    ) -> tuple[ParsedMSARecord, ...]:
        lines = text.splitlines()
        if not lines or "clustal" not in lines[0].lower():
            raise MSAParseError(
                "CLUSTALW document must begin with a CLUSTAL header."
            )

        fragments: dict[str, list[str]] = {}
        descriptions: dict[str, str | None] = {}

        for raw_line in lines[1:]:
            line = raw_line.strip()
            if not line:
                continue

            parts = line.split()
            if len(parts) < 2:
                continue

            name = parts[0]
            residues = parts[1].upper().replace(".", "-")

            if re.fullmatch(r"[*:. \-]+", residues):
                continue

            fragments.setdefault(name, []).append(residues)
            descriptions.setdefault(name, None)

        records = [
            ParsedMSARecord(
                name=name,
                residues="".join(sequence_fragments),
                description=descriptions[name],
            )
            for name, sequence_fragments in fragments.items()
        ]
        return self._normalize_records(records)
