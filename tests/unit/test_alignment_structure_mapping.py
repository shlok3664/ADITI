from aditi.domain.entities.identity import EntityIdentity
from aditi.domain.sequences.alignment.aligned_sequence import AlignedSequence
from aditi.domain.structures.models import Chain, ProteinResidue
from aditi.modules.mapping.sequence_structure import SequenceStructureMappingService


def test_mapping_maps_columns_and_handles_gap():
    aligned_sequence = AlignedSequence(
        sequence_identity=EntityIdentity.generate(),
        residues="MKT--A",
        position_mapping=(0, 1, 2, None, None, 3),
    )
    chain = Chain(
        identifier="A",
        residues=tuple(
            ProteinResidue(name="X", sequence_number=number)
            for number in (1, 2, 3, 4)
        ),
    )

    mapping = SequenceStructureMappingService().map_sequence(
        aligned_sequence,
        chain,
        residue_offset=1,
    )

    assert mapping.mapped_count == 4
    assert mapping.missing_count == 2
    assert mapping.entries[3].status == "alignment_gap"
    assert mapping.entries[5].residue_number == 4


def test_mapping_marks_missing_structural_residue():
    aligned_sequence = AlignedSequence(
        sequence_identity=EntityIdentity.generate(),
        residues="MK",
        position_mapping=(0, 1),
    )
    chain = Chain(
        identifier="B",
        residues=(ProteinResidue(name="X", sequence_number=10),),
    )

    mapping = SequenceStructureMappingService().map_sequence(
        aligned_sequence,
        chain,
        residue_offset=10,
    )

    assert mapping.mapped_count == 1
    assert mapping.entries[1].status == "missing_residue"
