# MediQueue – AI-Powered Clinic Management System

MediQueue is a full-stack clinic management platform designed to simplify appointment booking, patient queue management, and doctor consultations. Built using the MERN stack, it provides a smooth experience for patients, doctors, and receptionists.

The platform allows patients to book appointments, receptionists to manage daily queues, and doctors to handle consultations with the help of AI-powered medical note summarization.

## Key Features

### 1. Appointment Booking
- Patients can search for doctors and view available appointment slots.
- Book and cancel appointments easily.
- Prevents double booking using MongoDB atomic operations and unique indexes.
- Handles simultaneous booking requests to maintain slot availability.

### 2. Real-Time Queue Management
- Live queue updates using Socket.IO.
- Receptionists can check in patients and manage waiting lists.
- Doctors can view upcoming appointments and update consultation status.
- Changes are reflected across dashboards without refreshing the page.

### 3. AI-Powered Medical Notes
- Doctors can enter consultation notes in simple, unstructured language.
- OpenAI API organizes notes into structured clinical summaries.
- Extracts chief complaints, symptoms, negative symptoms, treatments, and missing information.
- Includes a rule-based fallback when the AI service is unavailable.
- Doctors can review and edit AI-generated summaries before approval.

### 4. Role-Based Dashboards

**Patient**
- Search for doctors.
- View available appointment slots.
- Book and cancel appointments.
- Track upcoming visits.

**Receptionist**
- View daily patient appointments.
- Check in patients.
- Manage the waiting queue.
- Update patient status.

**Doctor**
- View daily appointments.
- Manage consultations.
- Generate AI-assisted medical summaries.
- Review and approve consultation notes.

## 👤 Quick Demo Role Switching

You can switch between any role with 1 click using the **Demo Switch** pill in the top navigation bar or on the login page:

| Role | Demo Account | Primary Features |
|---|---|---|
| **Patient** | `patient.john@mediqueue.com` (`password123`) | Specialist directory, slot calendar, booking, real-time status tracker, slot cancellation |
| **Receptionist** | `receptionist@mediqueue.com` (`password123`) | Live real-time queue, patient search, intake controls (Check-In → Waiting → Call In → Complete) |
| **Doctor** | `doctor.sarah@mediqueue.com` (`password123`) | Daily consultation caseload, patient examination spotlight, AI Medical Notes Studio |

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-Time Communication | Socket.IO |
| AI Integration | OpenAI API |
| Authentication | JWT, bcryptjs |
| API Integration | Axios, REST APIs |
| Deployment | Vercel, Render |

## Project Structure

```text
MediQueue/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   ├── vite.config.js
│   └── package.json
│
└── README.md
```

## Testing

MediQueue includes a concurrency testing script to check whether multiple patients can book the same appointment slot simultaneously.

```bash
cd backend
npm run test:concurrency
```

The test checks booking conflicts, successful reservations, and slot availability after cancellation.

## Future Improvements

- Email and appointment reminders.
- Prescription generation.
- Patient medical history.
- Advanced clinic analytics.
- Improved AI-assisted clinical documentation.

---

**MediQueue** brings appointment scheduling, real-time queue management, and AI-assisted documentation together to make clinic operations more organized and efficient.