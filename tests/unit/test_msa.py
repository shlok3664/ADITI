import pytest

from aditi.data.parsers.msa import MSAParseError, MSAParser
from aditi.domain.sequences.alphabet import SequenceAlphabet
from aditi.modules.sequence_alignment.msa_service import MSAService


def test_msa_parser_imports_aligned_fasta():
    source = """>seq1 human
MKT--A
>seq2 human
MKTAAA
"""
    records = MSAParser().parse(source, "fasta")

    assert [record.name for record in records] == ["seq1", "seq2"]
    assert records[0].residues == "MKT--A"
    assert records[1].residues == "MKTAAA"


def test_msa_parser_imports_clustalw():
    source = """CLUSTAL W (1.83) multiple sequence alignment

seq1  MKT--A
seq2  MKTAAA
*     **** *
"""
    records = MSAParser().parse(source, "clustal")

    assert len(records) == 2
    assert records[0].residues == "MKT--A"
    assert records[1].residues == "MKTAAA"


@pytest.mark.parametrize(
    "source",
    [
        ">seq1\nMKTA",
        ">seq1\nMKTA\n>seq1\nMKTA",
        ">seq1\nMKTA\n>seq2\nMKT",
    ],
)
def test_msa_parser_rejects_invalid_documents(source):
    with pytest.raises(MSAParseError):
        MSAParser().parse(source, "fasta")


def test_msa_service_builds_consensus_and_conservation():
    alignment = MSAService().import_alignment(
        ">seq1\nMKT--A\n>seq2\nMKTAAA\n",
        "fasta",
        SequenceAlphabet.PROTEIN,
    )

    assert alignment.sequence_count == 2
    assert alignment.alignment_length == 6
    assert alignment.consensus == "MKTAAA"
    assert alignment.gap_count == 2
    assert len(alignment.conservation_scores) == 6
