# Asset Management

Assets reuse the existing employee identity and audit services. School assets store category, code, serial number, acquisition metadata, warranty, location, status, and condition. Assignments record the employee or location, assigning actor, start, and return; assignment history is retained. Asset state changes are recorded through controlled service transitions.

The portal supports register, assign, return, and list workflows, with branch authorization and a row lock that prevents simultaneous active assignments. The asset tag token is opaque and is not a public data payload. Depreciation schedules, disposal authorization, inter-branch transfer, employee exit clearance, asset import/export, and generated QR image output are not implemented.
