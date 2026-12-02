from __future__ import annotations

from dataclasses import dataclass

from aditi.domain.entities.base import BiologicalEntity


@dataclass(frozen=True, slots=True, kw_only=True)
class Atom:
    """A Cartesian atom position in a protein structure."""

    serial: int
    name: str
    element: str
    x: float
    y: float
    z: float
    occupancy: float = 1.0
    temperature_factor: float = 0.0

    def __post_init__(self) -> None:
        if (
            isinstance(self.serial, bool)
            or not isinstance(self.serial, int)
            or self.serial < 1
        ):
            raise ValueError("Atom serial must be a positive integer.")
        if not isinstance(self.name, str) or not self.name.strip():
            raise ValueError("Atom name must be non-empty.")
        if not isinstance(self.element, str) or not self.element.strip():
            raise ValueError("Atom element must be non-empty.")
        for name, value in (
            ("x", self.x),
            ("y", self.y),
            ("z", self.z),
            ("occupancy", self.occupancy),
            ("temperature_factor", self.temperature_factor),
        ):
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise TypeError(f"{name} must be numeric.")


@dataclass(frozen=True, slots=True, kw_only=True)
class ProteinResidue:
    """A residue with chain-local and author-provided numbering."""

    name: str
    sequence_number: int
    insertion_code: str | None = None
    atoms: tuple[Atom, ...] = ()

    def __post_init__(self) -> None:
        if not isinstance(self.name, str) or not self.name.strip():
            raise ValueError("Residue name must be non-empty.")
        if (
            isinstance(self.sequence_number, bool)
            or not isinstance(self.sequence_number, int)
        ):
            raise TypeError("Residue sequence number must be an integer.")
        if self.insertion_code is not None and (
            not isinstance(self.insertion_code, str)
            or len(self.insertion_code) != 1
        ):
            raise ValueError("Residue insertion code must be one character.")
        if not isinstance(self.atoms, tuple):
            raise TypeError("Residue atoms must be provided as a tuple.")

    @property
    def key(self) -> tuple[int, str | None]:
        return self.sequence_number, self.insertion_code


@dataclass(frozen=True, slots=True, kw_only=True)
class Chain:
    """A named polymer chain containing residues."""

    identifier: str
    residues: tuple[ProteinResidue, ...] = ()

    def __post_init__(self) -> None:
        if not isinstance(self.identifier, str) or len(self.identifier) != 1:
            raise ValueError("Chain identifier must be one character.")
        if not isinstance(self.residues, tuple):
            raise TypeError("Chain residues must be provided as a tuple.")


@dataclass(frozen=True, slots=True, kw_only=True)
class ProteinStructure(BiologicalEntity):
    """A normalized protein structure with chains and provenance."""

    name: str
    format: str
    chains: tuple[Chain, ...] = ()

    def __post_init__(self) -> None:
        BiologicalEntity.__post_init__(self)
        if not isinstance(self.name, str) or not self.name.strip():
            raise ValueError("Protein structure name must be non-empty.")
        if self.format not in {"pdb", "mmcif"}:
            raise ValueError("Supported structure formats are pdb and mmcif.")
        if not isinstance(self.chains, tuple):
            raise TypeError("Structure chains must be provided as a tuple.")

    @property
    def entity_type(self) -> str:
        return "protein_structure"
