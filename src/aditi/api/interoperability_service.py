from aditi.api.schemas.structures import ProteinStructureResponse
from aditi.data.adapters.rcsb import RCSBPDBAdapter
from aditi.data.importers.pdb import PDBImportService


class PDBInteroperabilityService:
    """Retrieve and normalize PDB structures from RCSB."""

    def __init__(
        self,
        adapter: RCSBPDBAdapter | None = None,
        importer: PDBImportService | None = None,
    ) -> None:
        if adapter is not None and not isinstance(adapter, RCSBPDBAdapter):
            raise TypeError("adapter must be an RCSBPDBAdapter.")
        if importer is not None and not isinstance(importer, PDBImportService):
            raise TypeError("importer must be a PDBImportService.")
        self._adapter = adapter if adapter is not None else RCSBPDBAdapter()
        self._importer = importer if importer is not None else PDBImportService()

    def fetch_pdb(self, pdb_id: str) -> ProteinStructureResponse:
        source = self._adapter.fetch_pdb(pdb_id)
        structure = self._importer.import_structure(source)
        return ProteinStructureResponse.from_structure(structure)

    def fetch_pdb_source(self, pdb_id: str) -> str:
        source = self._adapter.fetch_pdb(pdb_id)
        try:
            return source.decode("ascii")
        except UnicodeDecodeError as error:
            raise ValueError("RCSB returned a non-ASCII PDB document.") from error
