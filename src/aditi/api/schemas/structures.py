from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from aditi.domain.structures.models import ProteinStructure


class AtomSchema(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    serial: int = Field(ge=1)
    name: str = Field(min_length=1)
    element: str = Field(min_length=1)
    x: float
    y: float
    z: float
    occupancy: float
    temperature_factor: float


class ProteinResidueSchema(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    name: str = Field(min_length=1)
    sequence_number: int
    insertion_code: str | None = None
    atoms: tuple[AtomSchema, ...]


class ProteinChainSchema(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    identifier: str = Field(min_length=1, max_length=1)
    residues: tuple[ProteinResidueSchema, ...]


class ProteinStructureResponse(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    structure_identity: str
    name: str = Field(min_length=1)
    format: str
    pdb_identifier: str | None = None
    chains: tuple[ProteinChainSchema, ...]
    chain_count: int = Field(ge=0)
    residue_count: int = Field(ge=0)
    atom_count: int = Field(ge=0)

    @classmethod
    def from_structure(
        cls,
        structure: ProteinStructure,
    ) -> ProteinStructureResponse:
        chains = tuple(
            ProteinChainSchema(
                identifier=chain.identifier,
                residues=tuple(
                    ProteinResidueSchema(
                        name=residue.name,
                        sequence_number=residue.sequence_number,
                        insertion_code=residue.insertion_code,
                        atoms=tuple(
                            AtomSchema(
                                serial=atom.serial,
                                name=atom.name,
                                element=atom.element,
                                x=atom.x,
                                y=atom.y,
                                z=atom.z,
                                occupancy=atom.occupancy,
                                temperature_factor=atom.temperature_factor,
                            )
                            for atom in residue.atoms
                        ),
                    )
                    for residue in chain.residues
                ),
            )
            for chain in structure.chains
        )
        residue_count = sum(len(chain.residues) for chain in structure.chains)
        atom_count = sum(
            len(residue.atoms)
            for chain in structure.chains
            for residue in chain.residues
        )
        pdb_identifier = next(
            (
                identifier.value
                for identifier in structure.external_identifiers
                if identifier.namespace == "PDB"
            ),
            None,
        )
        return cls(
            structure_identity=str(structure.identity),
            name=structure.name,
            format=structure.format,
            pdb_identifier=pdb_identifier,
            chains=chains,
            chain_count=len(chains),
            residue_count=residue_count,
            atom_count=atom_count,
        )


class PDBSourceResponse(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    source: str = Field(min_length=1)

