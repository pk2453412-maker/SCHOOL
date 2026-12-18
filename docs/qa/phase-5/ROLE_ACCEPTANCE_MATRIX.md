# Role acceptance matrix

The actual permission registry exposes 32 roles, rather than the prompt's planned 25. The focused Phase 5 run did not execute login, dashboard, navigation, page/action, data-visibility, business-workflow, logout, or responsive acceptance for any role. Test-only credentials and isolated application accounts are not configured. Status for every row is therefore **DISCOVERED / NOT VERIFIED**.

| Context  | Role key                 | Display name           | Acceptance status |
| -------- | ------------------------ | ---------------------- | ----------------- |
| Platform | `SUPER_ADMIN`            | Super Admin            | Not verified      |
| Platform | `PLATFORM_ADMIN`         | Platform Admin         | Not verified      |
| Platform | `WEBSITE_DESIGNER`       | Website Designer       | Not verified      |
| Platform | `SUPPORT_EXECUTIVE`      | Support Executive      | Not verified      |
| Platform | `SALES_EXECUTIVE`        | Sales Executive        | Not verified      |
| Platform | `BILLING_MANAGER`        | Billing Manager        | Not verified      |
| School   | `SCHOOL_OWNER`           | School Owner           | Not verified      |
| School   | `SCHOOL_ADMIN`           | School Admin           | Not verified      |
| School   | `BRANCH_ADMIN`           | Branch Admin           | Not verified      |
| School   | `PRINCIPAL`              | Principal              | Not verified      |
| School   | `VICE_PRINCIPAL`         | Vice Principal         | Not verified      |
| School   | `ACADEMIC_COORDINATOR`   | Academic Coordinator   | Not verified      |
| School   | `EXAMINATION_CONTROLLER` | Examination Controller | Not verified      |
| School   | `TEACHER`                | Teacher                | Not verified      |
| School   | `CLASS_TEACHER`          | Class Teacher          | Not verified      |
| School   | `ACCOUNTANT`             | Accountant             | Not verified      |
| School   | `HR_MANAGER`             | HR Manager             | Not verified      |
| School   | `RECEPTIONIST`           | Receptionist           | Not verified      |
| School   | `ADMISSION_MANAGER`      | Admission Manager      | Not verified      |
| School   | `LIBRARIAN`              | Librarian              | Not verified      |
| School   | `TRANSPORT_MANAGER`      | Transport Manager      | Not verified      |
| School   | `TRANSPORT_DRIVER`       | Transport Driver       | Not verified      |
| School   | `BUS_ATTENDANT`          | Bus Attendant          | Not verified      |
| School   | `HOSTEL_WARDEN`          | Hostel Warden          | Not verified      |
| School   | `INVENTORY_MANAGER`      | Inventory Manager      | Not verified      |
| School   | `INVENTORY_CLERK`        | Inventory Clerk        | Not verified      |
| School   | `PROCUREMENT_MANAGER`    | Procurement Manager    | Not verified      |
| School   | `ASSET_MANAGER`          | Asset Manager          | Not verified      |
| School   | `FRONT_OFFICE_STAFF`     | Front Office Staff     | Not verified      |
| School   | `WEBSITE_MANAGER`        | Website Manager        | Not verified      |
| School   | `STUDENT`                | Student                | Not verified      |
| School   | `PARENT`                 | Parent                 | Not verified      |

The external sales/client-acquisition product is out of scope. The `SALES_EXECUTIVE` role is present in the platform role registry, but no sales workflow was tested or modified by Phase 5.
