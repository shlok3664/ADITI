import pytest

from aditi.data.adapters.uniprot import (
    UniProtCrossReferenceAdapter,
    UniProtIdentifierError,
)


@pytest.mark.parametrize("accession", ["P12345", "O12345"])
def test_uniprot_adapter_creates_valid_identifier(accession):
    identifier = UniProtCrossReferenceAdapter().create_identifier(accession)

    assert identifier.namespace == "UniProt"
    assert identifier.value == accession
    assert identifier.url.endswith(accession)


def test_uniprot_adapter_rejects_invalid_identifier():
    with pytest.raises(UniProtIdentifierError):
        UniProtCrossReferenceAdapter().create_identifier("INVALID!")
