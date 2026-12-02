import pytest

from aditi.data.importers.pdb import PDBImportService
from aditi.data.parsers.pdb import PDBParseError, PDBParser

PDB_DOCUMENT = """HEADER    TEST STRUCTURE                            01-JAN-25   1ABC
TITLE     TEST PDB STRUCTURE
ATOM      1  N   ALA A   1       1.000   2.000   3.000  1.00 20.00           N
ATOM      2  CA  ALA A   1       4.000   5.000   6.000  1.00 21.00           C
ATOM      3  N   GLY A   2       7.000   8.000   9.000  1.00 22.00           N
ATOM      4  O   HOH B   1      10.000  11.000  12.000  1.00 23.00           O
END
"""


def test_pdb_parser_reads_header_title_and_atoms():
    parsed = PDBParser().parse(PDB_DOCUMENT)

    assert parsed.identifier == "1ABC"
    assert parsed.title == "TEST PDB STRUCTURE"
    assert len(parsed.atoms) == 4
    assert parsed.atoms[0].chain == "A"
    assert parsed.atoms[0].residue_name == "ALA"


def test_pdb_importer_groups_atoms_by_chain_and_residue():
    structure = PDBImportService().import_structure(PDB_DOCUMENT)

    assert structure.format == "pdb"
    assert len(structure.chains) == 2
    assert len(structure.chains[0].residues) == 2
    assert len(structure.chains[0].residues[0].atoms) == 2
    assert {identifier.value for identifier in structure.external_identifiers} == {"1ABC"}


@pytest.mark.parametrize(
    "source",
    ["", "HEADER only", "ATOM      1  N   ALA A   1"],
)
def test_pdb_parser_rejects_invalid_documents(source):
    with pytest.raises(PDBParseError):
        PDBParser().parse(source)
