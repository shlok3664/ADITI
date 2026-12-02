from __future__ import annotations

import re
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


class RCSBResourceError(RuntimeError):
    """Raised when an RCSB resource cannot be retrieved."""


class RCSBPDBAdapter:
    """Retrieve open PDB coordinate files from RCSB."""

    BASE_URL = "https://files.rcsb.org/download"
    PDB_IDENTIFIER_PATTERN = re.compile(r"^[0-9A-Za-z]{4}$")

    def fetch_pdb(self, pdb_id: str) -> bytes:
        if not isinstance(pdb_id, str):
            raise TypeError("PDB identifier must be a string.")
        identifier = pdb_id.strip().lower()
        if not self.PDB_IDENTIFIER_PATTERN.fullmatch(identifier):
            raise RCSBResourceError(
                "PDB identifier must contain exactly four letters or digits."
            )

        url = f"{self.BASE_URL}/{identifier.upper()}.pdb"
        try:
            with urlopen(url, timeout=30) as response:
                source = response.read()
        except (HTTPError, URLError, TimeoutError) as error:
            raise RCSBResourceError(
                f"Could not retrieve PDB '{identifier.upper()}'."
            ) from error

        if not source:
            raise RCSBResourceError(
                f"RCSB returned an empty PDB document for '{identifier.upper()}'."
            )
        return source
