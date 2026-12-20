# Acquisition and stock verification

An authenticated restricted runtime could save inventory-related audit events but received HTTP 500 when reading the history. The migration adds a bounded reader for the two library actions under tenant context while leaving general audit reads restricted. The server determines visible branch library IDs before reading an operational history.

The isolated walk-through previews shelf observations, compares duplicate/unknown counts, saves a confirmed observation set and reads the history. It also receives and checks an isolated donation batch. See the coverage and defect register for the actual retest outcome.
