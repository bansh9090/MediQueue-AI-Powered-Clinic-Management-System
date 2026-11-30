import React from 'react';
import Badge from '../common/Badge';
import {
  UserCheck,
  Clock,
  Stethoscope,
  CheckCircle2,
  XCircle,
  Phone,
  FileText,
} from 'lucide-react';

const LiveQueueTable = ({
  appointments = [],
  onUpdateStatus,
  onCancelAppointment,
  onOpenNotes,
  isDoctorView = false,
}) => {
  if (appointments.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h4 className="text-base font-bold text-slate-700">No Patients in Queue</h4>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
          There are no appointments matching your current filter criteria for today.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <th className="py-3.5 px-4 text-center w-16">Queue #</th>
              <th className="py-3.5 px-4">Patient Information</th>
              {!isDoctorView && <th className="py-3.5 px-4">Assigned Doctor</th>}
              <th className="py-3.5 px-4">Time Slot</th>
              <th className="py-3.5 px-4">Reason</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {appointments.map((apt) => {
              const patient = apt.patientId || {};
              const doctor = apt.doctorId || {};
              const slot = apt.slotId || {};
              const isConsulting = apt.status === 'in-consultation';

              return (
                <tr
                  key={apt._id}
                  className={`transition hover:bg-slate-50/80 ${
                    isConsulting ? 'bg-purple-50/30' : ''
                  }`}
                >
                  {/* Queue Number */}
                  <td className="py-4 px-4 text-center">
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-bold text-xs ${
                        isConsulting
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Q{apt.queueNumber || '-'}
                    </span>
                  </td>

                  {/* Patient Info */}
                  <td className="py-4 px-4">
                    <div className="font-bold text-slate-900">{patient.name || 'Anonymous'}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{patient.phone || 'No phone'}</span>
                    </div>
                  </td>

                  {/* Doctor Info */}
                  {!isDoctorView && (
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-800 text-xs">
                        {doctor.userId?.name || 'Assigned Physician'}
                      </div>
                      <div className="text-[11px] text-blue-600 font-medium">
                        {doctor.specialization || 'Clinical Staff'}
                      </div>
                    </td>
                  )}

                  {/* Time Slot */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{slot.startTime || 'Scheduled'} - {slot.endTime || ''}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{apt.appointmentDate}</div>
                  </td>

                  {/* Reason */}
                  <td className="py-4 px-4 max-w-xs">
                    <span className="text-xs text-slate-600 line-clamp-2" title={apt.reason}>
                      {apt.reason || 'General Consultation'}
                    </span>
                  </td>

                  {/* Status Badge */}
                  <td className="py-4 px-4">
                    <Badge status={apt.status} />
                  </td>

                  {/* Workflow Actions */}
                  <td className="py-4 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      {/* Doctor Consultation Notes Action */}
                      {isDoctorView && onOpenNotes && (
                        <button
                          onClick={() => onOpenNotes(apt)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition flex items-center gap-1"
                          title="Open AI Medical Notes"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>AI Notes</span>
                        </button>
                      )}

                      {/* State transitions */}
                      {apt.status === 'booked' && (
                        <button
                          onClick={() => onUpdateStatus(apt._id, 'checked-in')}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1 shadow-2xs"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Check In</span>
                        </button>
                      )}

                      {apt.status === 'checked-in' && (
                        <button
                          onClick={() => onUpdateStatus(apt._id, 'waiting')}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white transition flex items-center gap-1 shadow-2xs"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>To Waiting</span>
                        </button>
                      )}

                      {apt.status === 'waiting' && (
                        <button
                          onClick={() => onUpdateStatus(apt._id, 'in-consultation')}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white transition flex items-center gap-1 shadow-2xs animate-pulse"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                          <span>Call In</span>
                        </button>
                      )}

                      {apt.status === 'in-consultation' && (
                        <button
                          onClick={() => onUpdateStatus(apt._id, 'completed')}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white transition flex items-center gap-1 shadow-2xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete</span>
                        </button>
                      )}

                      {/* Cancel action */}
                      {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                        <button
                          onClick={() => onCancelAppointment(apt._id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Cancel Appointment"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LiveQueueTable;
