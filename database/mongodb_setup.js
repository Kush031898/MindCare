// MindCare AI: MongoDB Collections & Indexes Setup
// Database: mindcare_ai

use("mindcare_ai");

db.createCollection("counters");
db.createCollection("users");
db.createCollection("patients");
db.createCollection("eeg_screenings");
db.createCollection("mdq_assessments");
db.createCollection("mood_logs");

db.users.createIndex({ id: 1 }, { unique: true });
db.users.createIndex({ email: 1 }, { unique: true });

db.patients.createIndex({ id: 1 }, { unique: true });
db.patients.createIndex({ patient_code: 1 }, { unique: true });

db.eeg_screenings.createIndex({ id: 1 }, { unique: true });
db.eeg_screenings.createIndex({ screening_code: 1 }, { unique: true });
db.eeg_screenings.createIndex({ patient_id: 1 });
db.eeg_screenings.createIndex({ performed_by_user_id: 1 });
db.eeg_screenings.createIndex({ clinician_status: 1 });

db.mdq_assessments.createIndex({ id: 1 }, { unique: true });
db.mdq_assessments.createIndex({ patient_id: 1 });
db.mdq_assessments.createIndex({ user_id: 1 });

db.mood_logs.createIndex({ id: 1 }, { unique: true });
db.mood_logs.createIndex({ patient_id: 1, log_date: 1 });
db.mood_logs.createIndex({ user_id: 1, log_date: 1 });
db.mood_logs.createIndex({ id: -1 });
