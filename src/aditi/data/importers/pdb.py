from aditi.data.parsers.pdb import PDBParser
from aditi.domain.entities.identifiers import ExternalIdentifier
from aditi.domain.structures.models import (
    Atom,
    Chain,
    ProteinResidue,
    ProteinStructure,
)


class PDBImportError(ValueError):
    """Raised when a parsed PDB structure cannot become a domain structure."""


class PDBImportService:
    """Convert PDB coordinates into normalized domain structure models."""

    def __init__(self, parser: PDBParser | None = None) -> None:
        if parser is not None and not isinstance(parser, PDBParser):
            raise TypeError("parser must be a PDBParser instance.")
        self._parser = parser if parser is not None else PDBParser()

    def import_structure(self, source: str | bytes) -> ProteinStructure:
        parsed = self._parser.parse(source)
        chain_residues: dict[str, dict[tuple[int, str | None], ProteinResidue]] = {}

        for parsed_atom in parsed.atoms:
            residues = chain_residues.setdefault(parsed_atom.chain, {})
            residue_key = (
                parsed_atom.residue_number,
                parsed_atom.insertion_code,
            )

            atom = Atom(
                serial=parsed_atom.serial,
                name=parsed_atom.name,
                element=parsed_atom.element,
                x=parsed_atom.x,
                y=parsed_atom.y,
                z=parsed_atom.z,
                occupancy=parsed_atom.occupancy,
                temperature_factor=parsed_atom.temperature_factor,
            )
            residue = residues.get(residue_key)
            if residue is None:
                residue = ProteinResidue(
                    name=parsed_atom.residue_name,
                    sequence_number=parsed_atom.residue_number,
                    insertion_code=parsed_atom.insertion_code,
                    atoms=(atom,),
                )
            else:
                residue = ProteinResidue(
                    name=residue.name,
                    sequence_number=residue.sequence_number,
                    insertion_code=residue.insertion_code,
                    atoms=residue.atoms + (atom,),
                )
            residues[residue_key] = residue

        chains = tuple(
            Chain(
                identifier=chain_identifier,
                residues=tuple(residue_map.values()),
            )
            for chain_identifier, residue_map in chain_residues.items()
        )

        external_identifiers = (
            (
                ExternalIdentifier(
                    namespace="PDB",
                    value=parsed.identifier,
                ),
            )
            if parsed.identifier
            else ()
        )
        return ProteinStructure(
            name=parsed.title,
            format="pdb",
            chains=chains,
            external_identifiers=external_identifiers,
        )
