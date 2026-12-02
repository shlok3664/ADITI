from fastapi.testclient import TestClient

from aditi.api.interoperability_service import PDBInteroperabilityService
from aditi.api.main import create_app
from aditi.data.adapters.rcsb import RCSBPDBAdapter

PDB_DOCUMENT = """HEADER    TEST STRUCTURE                            01-JAN-25   1ABC
TITLE     TEST PDB STRUCTURE
ATOM      1  N   ALA A   1       1.000   2.000   3.000  1.00 20.00           N
END
"""


class TestAdapter(RCSBPDBAdapter):
    def fetch_pdb(self, pdb_id: str) -> bytes:
        assert pdb_id == "1abc"
        return PDB_DOCUMENT.encode("ascii")


def test_rcsb_endpoint_fetches_and_normalizes_structure():
    service = PDBInteroperabilityService(adapter=TestAdapter())
    client = TestClient(
        create_app(interoperability_service=service)
    )

    response = client.get("/api/v1/structures/rcsb/1abc")

    assert response.status_code == 200
    result = response.json()
    assert result["pdb_identifier"] == "1ABC"
    assert result["chain_count"] == 1
