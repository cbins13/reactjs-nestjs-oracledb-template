# Repository instructions

## Database schema

Whenever you change the database structure, update [the Oracle schema diagram](backend/database/schema.md) in the same change. Keep its tables, columns, types, constraints, and relationships aligned with the resulting schema.

## Tables

Build data tables with [DataTable](frontend/src/components/data-table/data-table.tsx), and support bulk delete wherever its records can be deleted one at a time:

- **Frontend:** pass `bulkDelete`. Use `null` only for read-only tables, or when the person lacks the delete permission.
- **Backend:** add `POST /<resource>/bulk-delete` with the same permission as the single delete. Delete everything or nothing in one transaction, and write one audit entry per record after it commits. Use the helpers in [bulk-delete.ts](backend/src/common/bulk-delete.ts).

Employees is the working example. See the [API guide](backend/README.md) and the [page guide](frontend/src/app/admin/README.md).
