import pytest

from aditi.data.adapters.rcsb import RCSBPDBAdapter, RCSBResourceError


def test_rcsb_adapter_rejects_invalid_identifier():
    with pytest.raises(RCSBResourceError):
        RCSBPDBAdapter().fetch_pdb("invalid")


def test_rcsb_adapter_accepts_four_character_identifier(monkeypatch):
    observed_urls: list[str] = []

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc_value, traceback):
            return False

        def read(self):
            return b"ATOM test PDB"

    def fake_urlopen(url, timeout):
        observed_urls.append(url)
        assert timeout == 30
        return Response()

    monkeypatch.setattr(
        "aditi.data.adapters.rcsb.urlopen",
        fake_urlopen,
    )

    source = RCSBPDBAdapter().fetch_pdb("1abc")

    assert source == b"ATOM test PDB"
    assert observed_urls == ["https://files.rcsb.org/download/1ABC.pdb"]
