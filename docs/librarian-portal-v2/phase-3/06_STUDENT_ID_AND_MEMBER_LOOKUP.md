# Student ID and member lookup

The member list searches the selected authorized library by membership number, name, student admission number or employee code. Selecting a result opens its status, current borrowing and policy capacity before issue.

Official printed student ID QR codes are submitted to the authenticated school library member endpoint. The server parses the expected card verification path as data and checks the card's existing credentials, status, expiry and linked member inside the school and library authorization scope. The client receives only the resolved library member ID. Invalid cards and unavailable cameras leave manual member search available.
