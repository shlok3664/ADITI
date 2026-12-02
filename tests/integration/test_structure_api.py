from fastapi.testclient import TestClient

from aditi.api.main import create_app

PDB_DOCUMENT = """HEADER    TEST STRUCTURE                            01-JAN-25   1ABC
TITLE     TEST PDB STRUCTURE
ATOM      1  N   ALA A   1       1.000   2.000   3.000  1.00 20.00           N
ATOM      2  CA  ALA A   1       4.000   5.000   6.000  1.00 21.00           C
ATOM      3  N   GLY A   2       7.000   8.000   9.000  1.00 22.00           N
END
"""


def test_pdb_endpoint_returns_normalized_structure():
    client = TestClient(create_app())

    response = client.post(
        "/api/v1/structures/import/pdb",
        content=PDB_DOCUMENT.encode("ascii"),
        headers={"Content-Type": "chemical/x-pdb"},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["format"] == "pdb"
    assert result["pdb_identifier"] == "1ABC"
    assert result["chain_count"] == 1
    assert result["residue_count"] == 2
    assert result["atom_count"] == 3


def test_pdb_endpoint_rejects_empty_body():
    client = TestClient(create_app())

    response = client.post(
        "/api/v1/structures/import/pdb",
        content=b"",
        headers={"Content-Type": "chemical/x-pdb"},
    )

    assert response.status_code == 422


def test_pdb_endpoint_rejects_unsupported_content_type():
    client = TestClient(create_app())

    response = client.post(
        "/api/v1/structures/import/pdb",
        content=PDB_DOCUMENT.encode("ascii"),
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == 415
