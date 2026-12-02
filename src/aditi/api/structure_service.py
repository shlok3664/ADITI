from aditi.api.schemas.structures import ProteinStructureResponse
from aditi.data.importers.pdb import PDBImportService


class StructureAPIService:
    def __init__(self, importer: PDBImportService | None = None) -> None:
        if importer is not None and not isinstance(importer, PDBImportService):
            raise TypeError("importer must be a PDBImportService instance.")
        self._importer = importer if importer is not None else PDBImportService()

    def import_pdb(self, source: str | bytes) -> ProteinStructureResponse:
        structure = self._importer.import_structure(source)
        return ProteinStructureResponse.from_structure(structure)
