// Loads the screens. Imported by app.js only after the Firebase config is filled in.
import { initPlans } from "./plans.js";
import { initNew } from "./newmember.js";
import { initRenewal } from "./renewal.js";
import { initMembers } from "./members.js";
import { initReports } from "./reports.js";
import { initExport } from "./export.js";
import { initAccess } from "./tempaccess.js";
import { initStaffRecord } from "./staffrecord.js";

export function initFeatures() { initPlans(); initNew(); initRenewal(); initMembers(); initReports(); initExport(); initAccess(); initStaffRecord(); }
