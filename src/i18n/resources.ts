import enCommon from './locales/en/common.json' with { type: 'json' };
import faCommon from './locales/fa/common.json' with { type: 'json' };
import enAcademics from './locales/en/academics.json' with { type: 'json' };
import faAcademics from './locales/fa/academics.json' with { type: 'json' };
import enAuth from './locales/en/auth.json' with { type: 'json' };
import faAuth from './locales/fa/auth.json' with { type: 'json' };
import enEnrollment from './locales/en/enrollment.json' with { type: 'json' };
import faEnrollment from './locales/fa/enrollment.json' with { type: 'json' };
import enFinance from './locales/en/finance.json' with { type: 'json' };
import faFinance from './locales/fa/finance.json' with { type: 'json' };
import enGrades from './locales/en/grades.json' with { type: 'json' };
import faGrades from './locales/fa/grades.json' with { type: 'json' };
import enPeople from './locales/en/people.json' with { type: 'json' };
import faPeople from './locales/fa/people.json' with { type: 'json' };
import enScheduling from './locales/en/scheduling.json' with { type: 'json' };
import faScheduling from './locales/fa/scheduling.json' with { type: 'json' };
import enUi from './locales/en/ui.json' with { type: 'json' };
import faUi from './locales/fa/ui.json' with { type: 'json' };

export const defaultNS = 'common';
export const resources = {
  en: {
    common: enCommon,
    academics: enAcademics,
    auth: enAuth,
    enrollment: enEnrollment,
    finance: enFinance,
    grades: enGrades,
    people: enPeople,
    scheduling: enScheduling,
    ui: enUi,
  },
  fa: {
    common: faCommon,
    academics: faAcademics,
    auth: faAuth,
    enrollment: faEnrollment,
    finance: faFinance,
    grades: faGrades,
    people: faPeople,
    scheduling: faScheduling,
    ui: faUi,
  },
};
