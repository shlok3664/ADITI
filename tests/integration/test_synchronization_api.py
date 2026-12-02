from fastapi.testclient import TestClient

from aditi.api.main import create_app


def test_synchronization_endpoint_maps_msa_column_to_residue():
    client = TestClient(create_app())

    response = client.post(
        "/api/v1/synchronization/map",
        json={
            "aligned_residues": "MK-T",
            "position_mapping": [0, 1, None, 2],
            "chain_identifier": "A",
            "residue_numbers": [10, 11, 12],
            "residue_offset": 10,
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["chain_identifier"] == "A"
    assert result["mapped_count"] == 3
    assert result["missing_count"] == 1
    assert result["entries"][2]["status"] == "alignment_gap"
