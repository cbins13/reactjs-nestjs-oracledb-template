# HSU rollout rehearsal

## Oracle preflight

Run the read-only preflight from the repository root against the intended application schema.

```powershell
npm --prefix backend run hsu:preflight
```

The preflight checks the migration ledger, HSU tables and triggers, configuration rows, video playlist constraints, and permission definitions. It reports the database clock offset for comparison with the public board’s Asia/Manila clock. HSU assignments, display files, and device behavior require the checks below.

Before applying pending migrations, confirm the target schema and review all pending migrations. Use an account authorized to create the schema objects. Oracle requires CREATE TRIGGER for triggers in the owner’s schema. [Migration guide](../src/database/migrations/README.md) · [Oracle trigger prerequisites](https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/CREATE-TRIGGER.html)

After applying migrations, run the preflight again. If video is used, set HSU_VIDEO_DIR on the API host and register an MP4 or WebM file in Content Admin. Browser-only display checks can use fixtures, while device acceptance uses the actual deployed media and printer.

## Acceptance on the target devices

Use an empty or disposable clinic queue for rehearsal and synthetic ticket data.

| Scenario | Procedure | Pass condition |
| --- | --- | --- |
| A01, A22, A25, A33 | Open the public kiosk and board signed out. Sign in as a queue viewer, queue editor, and content manager with their intended permissions. | The public screens load. Private pages and mutations follow the assigned capabilities. Queue viewers cannot edit tickets or list staff without the corresponding permissions. |
| A03–A09, A11 | Generate tickets from two kiosks. Retry after an uncertain save, test the last consultation slot, pause and resume issuance, and reset while a reservation is in flight. Cross noon and midnight on the target Oracle clock. | Each saved row has one number, the retry returns the same ticket, capacity follows database time, and pre-reset or previous-day receipts are rejected. |
| A14–A17, A23 | Toggle the queue chime in Content Admin while the public board is open. Serve a waiting ticket with the chime enabled and repeat with it disabled. Check the board through a refresh failure and during embedded ticket entry. Verify reduced motion and access to long queues. | The board follows the saved sound setting, chimes once for an observed transition when enabled, and keeps polling through refresh failures and ticket entry. |
| A18, A19, A24 | On the actual kiosk, print and cancel both standalone and embedded tickets. Reprint one ticket and issue a staff priority ticket. Use 80 mm paper and include an extended ticket code. | Paper output is readable and centered. Cancelling or reprinting preserves the saved row and counter. Priority markings print correctly. |
| A20, A21, A24, A32 | Activate an image playlist and a video playlist. Reload the display, test audio settings and missing media fallback, then run the display for a clinic shift. | The selected files play in order, announcements update, and the queue continues refreshing through media failures. |
| A28–A31 | Generate a report spanning two dates and export the table plus one chart and all charts. | The table and exports reflect the same snapshot and include matching voided tickets. |

## Rehearsal record

| Check | Result |
| --- | --- |
| Configured Oracle connection | Thick mode returned ORA-12638. A process-scoped thin-mode run reached Oracle 19.3 with a +08:00 database clock, found all six HSU migrations pending, and found that the application account lacks CREATE TRIGGER. [Oracle error reference](https://docs.oracle.com/en/error-help/db/ora-12638/) |
| Isolated Oracle | Queue issuance, rapid reset invalidation, directory snapshots, reporting, and media reads and mutations were exercised with scratch objects. The configured account could not create migration triggers. |
| Browser rehearsal | Chrome fixture checks covered public and staff workflows, fallback and recovery, and report downloads. The thermal template fit an extended ticket code on one 80 mm PDF page. Reprinting rendered the same ticket and made no additional save request. |
| Target hardware | The development host had no identifiable thermal printer queue. Physical output, silent-print configuration, and a full-shift display run remain pending on target hardware. |
