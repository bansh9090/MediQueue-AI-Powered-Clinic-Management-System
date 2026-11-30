import React from 'react';
import { Calendar, Clock, MapPin, Award } from 'lucide-react';

const DoctorCard = ({ doctor, onSelectDoctor }) => {
  const doctorName = doctor.userId?.name || 'Dr. Medical Specialist';
  const email = doctor.userId?.email || '';
  const initial = doctorName.replace('Dr.', '').trim().charAt(0) || 'D';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white text-xl font-bold shadow-md shadow-blue-500/20 shrink-0">
              {initial}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">{doctorName}</h3>
              <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 mt-1">
                {doctor.specialization}
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
          {doctor.bio || 'Dedicated medical professional delivering high quality care.'}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 mb-5 bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-blue-600" />
            <span>{doctor.experienceYears || 5}+ Years Exp</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-600" />
            <span>{doctor.roomNumber || 'Room 101'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>{doctor.consultationDuration || 30} mins slot</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>Mon - Fri Active</span>
          </div>
        </div>
      </div>

      <button
        onClick={() => onSelectDoctor(doctor)}
        className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition shadow-xs flex items-center justify-center gap-2"
      >
        <Calendar className="w-4 h-4" />
        <span>Select & View Slots</span>
      </button>
    </div>
  );
};

export default DoctorCard;
