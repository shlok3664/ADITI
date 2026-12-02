from fastapi.testclient import TestClient

from aditi.api.interoperability_service import PDBInteroperabilityService
from aditi.api.main import create_app
from aditi.data.adapters.rcsb import RCSBPDBAdapter

PDB_DOCUMENT = """HEADER    TEST STRUCTURE                            01-JAN-25   1ABC
ATOM      1  N   ALA A   1       1.000   2.000   3.000  1.00 20.00           N
END
"""


class TestAdapter(RCSBPDBAdapter):
    def fetch_pdb(self, pdb_id: str) -> bytes:
        assert pdb_id == "1abc"
        return PDB_DOCUMENT.encode("ascii")


def test_rcsb_source_endpoint_returns_pdb_for_frontend_viewer():
    service = PDBInteroperabilityService(adapter=TestAdapter())
    client = TestClient(create_app(interoperability_service=service))

    response = client.get("/api/v1/structures/rcsb/1abc/source")

    assert response.status_code == 200
    assert response.json() == {"source": PDB_DOCUMENT}


def test_rcsb_source_endpoint_rejects_invalid_identifier():
    client = TestClient(create_app())

    response = client.get("/api/v1/structures/rcsb/invalid/source")

    assert response.status_code == 422
