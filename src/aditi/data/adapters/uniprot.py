from __future__ import annotations

import re

from aditi.domain.entities.identifiers import ExternalIdentifier


class UniProtIdentifierError(ValueError):
    """Raised when a UniProt accession is malformed."""


class UniProtCrossReferenceAdapter:
    """Create validated UniProt cross-references without fetching external data."""

    ACCESSION_PATTERN = re.compile(
        r"^[OPQ][0-9][A-Z0-9]{3}[0-9]|^[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2}$"
    )

    def create_identifier(self, accession: str) -> ExternalIdentifier:
        if not isinstance(accession, str):
            raise TypeError("UniProt accession must be a string.")
        normalized = accession.strip().upper()
        if not 6 <= len(normalized) <= 10:
            raise UniProtIdentifierError(
                "UniProt accession must contain 6 to 10 characters."
            )
        if not re.fullmatch(r"[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9][A-Z][A-Z0-9]{2}[0-9]", normalized):
            raise UniProtIdentifierError(
                f"Invalid UniProt accession '{normalized}'."
            )
        return ExternalIdentifier(
            namespace="UniProt",
            value=normalized,
            url=f"https://www.uniprot.org/uniprotkb/{normalized}",
        )
