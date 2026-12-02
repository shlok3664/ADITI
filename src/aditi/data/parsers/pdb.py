from __future__ import annotations

import re
from dataclasses import dataclass


class PDBParseError(ValueError):
    """Raised when a PDB document cannot be parsed."""


@dataclass(frozen=True, slots=True)
class ParsedAtom:
    serial: int
    name: str
    element: str
    chain: str
    residue_name: str
    residue_number: int
    insertion_code: str | None
    x: float
    y: float
    z: float
    occupancy: float
    temperature_factor: float


@dataclass(frozen=True, slots=True)
class ParsedPDBStructure:
    identifier: str | None
    title: str
    atoms: tuple[ParsedAtom, ...]


class PDBParser:
    """Parse the fixed-width PDB ATOM/HETATM coordinate subset."""

    def parse(self, source: str | bytes) -> ParsedPDBStructure:
        if not isinstance(source, (str, bytes)):
            raise TypeError("PDB source must be a string or bytes.")
        if isinstance(source, bytes):
            try:
                source = source.decode("ascii")
            except UnicodeDecodeError as error:
                raise PDBParseError(
                    "PDB document must contain valid ASCII text."
                ) from error
        if not source.strip():
            raise PDBParseError("PDB document cannot be empty.")

        identifier: str | None = None
        title_parts: list[str] = []
        atoms: list[ParsedAtom] = []

        for line_number, line in enumerate(source.splitlines(), start=1):
            record = line[0:6].strip()
            if record == "HEADER" and len(line) >= 66:
                identifier_match = re.search(r"\b([0-9][A-Za-z0-9]{3})\s*$", line)
                identifier = (
                    identifier_match.group(1).upper()
                    if identifier_match is not None
                    else line[62:66].strip() or None
                )
            elif record == "TITLE":
                title_parts.append(line[10:].strip())
            elif record in {"ATOM", "HETATM"}:
                if len(line) < 54:
                    raise PDBParseError(
                        f"PDB coordinate record on line {line_number} is too short."
                    )
                try:
                    serial = int(line[6:11].strip())
                    name = line[12:16].strip()
                    residue_name = line[17:20].strip()
                    chain = line[21:22].strip() or "_"
                    residue_number = int(line[22:26].strip())
                    insertion_code = line[26:27].strip() or None
                    x = float(line[30:38].strip())
                    y = float(line[38:46].strip())
                    z = float(line[46:54].strip())
                    occupancy = float(line[54:60].strip()) if len(line) >= 60 and line[54:60].strip() else 1.0
                    temperature_factor = float(line[60:66].strip()) if len(line) >= 66 and line[60:66].strip() else 0.0
                    element = line[76:78].strip() if len(line) >= 78 else name[0] if name else ""
                except (TypeError, ValueError) as error:
                    raise PDBParseError(
                        f"PDB coordinate record on line {line_number} is invalid."
                    ) from error
                if not name or not residue_name or not element:
                    raise PDBParseError(
                        f"PDB coordinate record on line {line_number} is missing required fields."
                    )
                atoms.append(
                    ParsedAtom(
                        serial=serial,
                        name=name,
                        element=element.upper(),
                        chain=chain,
                        residue_name=residue_name,
                        residue_number=residue_number,
                        insertion_code=insertion_code,
                        x=x,
                        y=y,
                        z=z,
                        occupancy=occupancy,
                        temperature_factor=temperature_factor,
                    )
                )

        if not atoms:
            raise PDBParseError(
                "PDB document does not contain any ATOM or HETATM records."
            )

        title = " ".join(title_parts).strip() or (
            f"PDB structure {identifier}" if identifier else "Unnamed PDB structure"
        )
        return ParsedPDBStructure(
            identifier=identifier,
            title=title,
            atoms=tuple(atoms),
        )
